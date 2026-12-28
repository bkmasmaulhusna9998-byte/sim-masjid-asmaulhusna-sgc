import { NextRequest, NextResponse } from 'next/server';
import { db, type SqlArgs } from '@/lib/db';
import { logAudit, requireApiUser } from '@/lib/auth';
import { canAccessReports } from '@/lib/permissions';

export async function GET(request: NextRequest) {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!canAccessReports(user!.role)) {
      return NextResponse.json({ error: 'Tidak memiliki akses ke laporan keuangan.' }, { status: 403 });
    }

    const sp = request.nextUrl.searchParams;
    const from = sp.get('from')?.trim() || '';
    const to = sp.get('to')?.trim() || '';
    const accountId = sp.get('account_id')?.trim() || '';
    const status = sp.get('status')?.trim() || 'approved';
    const type = sp.get('type')?.trim() || '';
    const exportLog = sp.get('log_export') === '1';

    const where: string[] = [];
    const args: SqlArgs = [];

    if (/^\d{4}-\d{2}-\d{2}$/.test(from)) {
      where.push('t.transaction_date >= ?');
      args.push(from);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      where.push('t.transaction_date <= ?');
      args.push(to);
    }
    if (accountId && accountId !== 'ALL' && Number.isSafeInteger(Number(accountId))) {
      where.push('t.account_id = ?');
      args.push(Number(accountId));
    }
    if (status && ['approved', 'pending', 'rejected'].includes(status)) {
      where.push('t.status = ?');
      args.push(status);
    }
    if (type && ['income', 'expense'].includes(type)) {
      where.push('t.type = ?');
      args.push(type);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const hasAccFilter = Boolean(accountId && accountId !== 'ALL' && Number.isSafeInteger(Number(accountId)));

    const [profileRes, accountsRes, txRes, priorRes, allApprovedPerAcc] = await Promise.all([
      db.execute('SELECT * FROM mosque_profile WHERE id=1'),
      db.execute('SELECT id, name, account_type, bank_name, account_number, opening_balance, is_active FROM financial_accounts ORDER BY id ASC'),
      db.execute({
        sql: `SELECT t.*,
                     fa.name AS account_name,
                     uc.name AS created_by_name,
                     ua.name AS approved_by_name
              FROM transactions t
              LEFT JOIN financial_accounts fa ON fa.id = t.account_id
              LEFT JOIN users uc ON uc.id = t.created_by
              LEFT JOIN users ua ON ua.id = t.approved_by
              ${whereSql}
              ORDER BY t.transaction_date ASC, t.id ASC`,
        args,
      }),
      /^\d{4}-\d{2}-\d{2}$/.test(from)
        ? db.execute({
            sql: `SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE -amount END), 0) AS net
                  FROM transactions
                  WHERE status='approved' AND transaction_date < ?
                  ${hasAccFilter ? 'AND account_id = ?' : ''}`,
            args: hasAccFilter ? [from, Number(accountId)] : [from],
          })
        : Promise.resolve({ rows: [{ net: 0 }] }),
      db.execute(
        `SELECT account_id,
                COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END), 0) AS total_in,
                COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END), 0) AS total_out
         FROM transactions
         WHERE status='approved'
         GROUP BY account_id`
      ),
    ]);

    const selectedAccRows = hasAccFilter
      ? accountsRes.rows.filter((a) => Number(a.id) === Number(accountId))
      : accountsRes.rows;

    const totalOpeningFromAccounts = selectedAccRows.reduce((sum, a) => sum + Number(a.opening_balance ?? 0), 0);
    const periodOpeningBalance =
      status === 'approved' ? totalOpeningFromAccounts + Number(priorRes.rows[0]?.net ?? 0) : 0;

    let totalIncome = 0;
    let totalExpense = 0;
    let running = periodOpeningBalance;
    const categoryMap = new Map<string, { category: string; type: string; count: number; total: number }>();

    const rows = txRes.rows.map((r) => {
      const amt = Number(r.amount ?? 0);
      if (r.type === 'income') {
        totalIncome += amt;
        if (status === 'approved') running += amt;
      } else {
        totalExpense += amt;
        if (status === 'approved') running -= amt;
      }
      const cKey = `${String(r.type)}::${String(r.category)}`;
      const existing = categoryMap.get(cKey);
      if (existing) {
        existing.count += 1;
        existing.total += amt;
      } else {
        categoryMap.set(cKey, { category: String(r.category), type: String(r.type), count: 1, total: amt });
      }
      return { ...r, amount: amt, running_balance: status === 'approved' ? running : null };
    });

    if (exportLog) {
      await logAudit({
        userId: user!.id,
        action: 'REPORT_EXPORT',
        resource: 'transactions',
        details: { from, to, accountId, status, rows: rows.length },
      });
    }

    const accMutMap = new Map<number, { total_in: number; total_out: number }>();
    for (const m of allApprovedPerAcc.rows) {
      accMutMap.set(Number(m.account_id), {
        total_in: Number(m.total_in ?? 0),
        total_out: Number(m.total_out ?? 0),
      });
    }

    const accountBalances = accountsRes.rows.map((a) => {
      const mut = accMutMap.get(Number(a.id)) ?? { total_in: 0, total_out: 0 };
      const opening = Number(a.opening_balance ?? 0);
      return {
        ...a,
        opening_balance: opening,
        total_in: mut.total_in,
        total_out: mut.total_out,
        balance: opening + mut.total_in - mut.total_out,
      };
    });

    return NextResponse.json({
      profile: profileRes.rows[0] ?? null,
      accounts: accountBalances,
      rows,
      categories: Array.from(categoryMap.values()).sort((a, b) => b.total - a.total),
      summary: {
        opening_balance: periodOpeningBalance,
        total_income: totalIncome,
        total_expense: totalExpense,
        closing_balance: status === 'approved' ? running : totalIncome - totalExpense,
        count: rows.length,
      },
    });
  } catch (err) {
    console.error('Reports GET error:', err);
    return NextResponse.json({ error: 'Gagal menyusun laporan keuangan.' }, { status: 500 });
  }
}
