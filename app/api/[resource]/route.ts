import { invalidatePublicCache } from '@/lib/public-data';
import { NextRequest, NextResponse } from 'next/server';
import { db, type SqlArgs } from '@/lib/db';
import { checkSameOrigin, logAudit, requireApiUser } from '@/lib/auth';
import { getModule } from '@/lib/modules';
import { hasModuleAction } from '@/lib/permissions';
import { parseResourceCreate } from '@/lib/validation';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ resource: string }> }
) {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;

    const { resource } = await context.params;
    const mod = getModule(resource);
    if (!mod) return NextResponse.json({ error: 'Modul tidak ditemukan.' }, { status: 404 });

    if (!hasModuleAction(user!.role, mod.key, 'read')) {
      return NextResponse.json({ error: 'Anda tidak memiliki izin melihat modul ini.' }, { status: 403 });
    }

    const q = request.nextUrl.searchParams.get('q')?.trim() || '';
    const statusFilter = request.nextUrl.searchParams.get('status')?.trim() || '';

    if (mod.key === 'transactions') {
      const where: string[] = [];
      const args: SqlArgs = [];
      if (statusFilter && ['pending', 'approved', 'rejected'].includes(statusFilter)) {
        where.push('t.status = ?');
        args.push(statusFilter);
      }
      if (q) {
        where.push("(t.category LIKE ? OR t.description LIKE ? OR COALESCE(t.reference_no, '') LIKE ?)");
        const like = `%${q}%`;
        args.push(like, like, like);
      }
      const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
      const result = await db.execute({
        sql: `SELECT t.*,
                     fa.name AS account_name,
                     uc.name AS created_by_name,
                     ua.name AS approved_by_name
              FROM transactions t
              LEFT JOIN financial_accounts fa ON fa.id = t.account_id
              LEFT JOIN users uc ON uc.id = t.created_by
              LEFT JOIN users ua ON ua.id = t.approved_by
              ${whereSql}
              ORDER BY t.transaction_date DESC, t.id DESC
              LIMIT 500`,
        args,
      });
      return NextResponse.json({ data: result.rows });
    }

    const result = await db.execute({
      sql: `SELECT * FROM ${mod.key} ORDER BY id DESC LIMIT 500`,
    });
    return NextResponse.json({ data: result.rows });
  } catch (err) {
    console.error('Resource GET error:', err);
    return NextResponse.json({ error: 'Gagal memuat data modul.' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ resource: string }> }
) {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!(await checkSameOrigin(request))) {
      return NextResponse.json({ error: 'Origin tidak valid' }, { status: 403 });
    }

    const { resource } = await context.params;
    const mod = getModule(resource);
    if (!mod) return NextResponse.json({ error: 'Modul tidak ditemukan.' }, { status: 404 });

    if (!hasModuleAction(user!.role, mod.key, 'create')) {
      return NextResponse.json({ error: 'Anda tidak memiliki izin menambah data di modul ini.' }, { status: 403 });
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = parseResourceCreate(mod.key, rawBody);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const dataObj = parsed.data;

    if (mod.key === 'transactions') {
      const accId = Number(dataObj.account_id ?? 1);
      const accCheck = await db.execute({
        sql: 'SELECT id FROM financial_accounts WHERE id=? AND is_active=1 LIMIT 1',
        args: [accId],
      });
      if (accCheck.rows.length === 0) {
        return NextResponse.json({ error: 'Akun kas/rekening yang dipilih tidak ditemukan atau nonaktif.' }, { status: 400 });
      }
    }

    const cols = Object.keys(dataObj);
    const vals: SqlArgs = cols.map((k) => dataObj[k]);

    if (mod.key === 'transactions') {
      cols.push('status', 'created_by');
      vals.push('pending', user!.id);
    }

    const placeholders = cols.map(() => '?').join(',');
    const ins = await db.execute({
      sql: `INSERT INTO ${mod.key} (${cols.join(',')}) VALUES (${placeholders})`,
      args: vals,
    });
    const recordId = Number(ins.lastInsertRowid);

    await logAudit({
      userId: user!.id,
      action: 'CREATE',
      resource: mod.key,
      recordId,
      details:
        mod.key === 'transactions'
          ? { type: dataObj.type, category: dataObj.category, amount: dataObj.amount, account_id: dataObj.account_id }
          : { fields: cols },
    });

    invalidatePublicCache(); return NextResponse.json({ ok: true, id: recordId }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toUpperCase().includes('UNIQUE')) {
      return NextResponse.json({ error: 'Data unik sudah ada (mis. kode aset atau nama akun kas kembar).' }, { status: 409 });
    }
    if (msg.toUpperCase().includes('FOREIGN KEY')) {
      return NextResponse.json({ error: 'Referensi data terkait tidak valid.' }, { status: 400 });
    }
    console.error('Resource POST error:', err);
    return NextResponse.json({ error: 'Gagal menyimpan data.' }, { status: 500 });
  }
}
