import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { logAudit, requireApiUser } from '@/lib/auth';
import { canAccessBackup } from '@/lib/permissions';

const BACKUP_TABLES = [
  'mosque_profile',
  'users',
  'committee_members',
  'financial_accounts',
  'transactions',
  'programs',
  'activities',
  'members',
  'donors',
  'social_assistance',
  'assets',
  'incoming_letters',
  'outgoing_letters',
  'meetings',
  'documents',
  'public_ads',
  'public_ad_comments',
  'public_requests',
  'public_settings',
  'prayer_cache',
  'friday_schedules',
  'kajian_rutin',
  'irma_members',
  'irma_programs',
  'ig_post_logs',
  'backup_logs',
  'audit_logs',
] as const;

function sqlLiteral(val: unknown): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (typeof val === 'bigint') return String(val);
  return `'${String(val).replace(/'/g, "''")}'`;
}

export async function GET(request: NextRequest) {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!canAccessBackup(user!.role)) {
      return NextResponse.json({ error: 'Hanya Ketua / Super Admin yang dapat mengakses Backup.' }, { status: 403 });
    }

    const format = request.nextUrl.searchParams.get('format');
    if (!format) {
      const logs = await db.execute(
        `SELECT b.id, u.name AS exported_by_name, b.format, b.table_count, b.row_count, b.notes, b.created_at
         FROM backup_logs b
         LEFT JOIN users u ON u.id = b.exported_by
         ORDER BY b.id DESC LIMIT 50`
      );
      const counts: Record<string, number> = {};
      for (const t of BACKUP_TABLES) {
        const c = await db.execute(`SELECT COUNT(*) AS total FROM ${t}`);
        counts[t] = Number(c.rows[0]?.total ?? 0);
      }
      return NextResponse.json({ logs: logs.rows, counts });
    }

    if (format !== 'json' && format !== 'sql') {
      return NextResponse.json({ error: 'Format backup harus json atau sql.' }, { status: 400 });
    }

    const dump: Record<string, Record<string, unknown>[]> = {};
    let totalRows = 0;

    for (const t of BACKUP_TABLES) {
      const query =
        t === 'users'
          ? 'SELECT id, name, username, role, is_active, created_at, updated_at FROM users ORDER BY id ASC'
          : `SELECT * FROM ${t} ORDER BY id ASC`;
      const res = await db.execute(query);
      const rows = res.rows.map((r) => ({ ...r })) as Record<string, unknown>[];
      dump[t] = rows;
      totalRows += rows.length;
    }

    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

    await db.execute({
      sql: 'INSERT INTO backup_logs(exported_by, format, table_count, row_count, notes) VALUES(?,?,?,?,?)',
      args: [user!.id, format, BACKUP_TABLES.length, totalRows, 'password_hash users diredaksi demi keamanan'],
    });
    await logAudit({
      userId: user!.id,
      action: 'BACKUP_EXPORT',
      resource: 'backup_logs',
      details: { format, table_count: BACKUP_TABLES.length, row_count: totalRows },
    });

    if (format === 'json') {
      const payload = JSON.stringify(
        {
          app: 'BKM ASMAULHUSNA',
          exported_at: new Date().toISOString(),
          exported_by: user!.username,
          security_note: 'Kolom password_hash pada tabel users sengaja tidak disertakan.',
          tables: dump,
        },
        null,
        2
      );
      return new NextResponse(payload, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="bkm-backup-${stamp}.json"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    const lines: string[] = [
      `-- BKM ASMAULHUSNA SQL Backup (${new Date().toISOString()})`,
      `-- Diekspor oleh: ${user!.username}`,
      `-- Catatan: password_hash pada tabel users sengaja tidak disertakan.`,
      '',
    ];
    for (const t of BACKUP_TABLES) {
      if (t === 'users') {
        lines.push('-- Tabel users tidak di-INSERT otomatis.');
        continue;
      }
      const rows = dump[t];
      if (!rows.length) continue;
      lines.push(`-- Tabel: ${t} (${rows.length} baris)`);
      for (const row of rows) {
        const cols = Object.keys(row);
        const vals = cols.map((c) => sqlLiteral(row[c]));
        lines.push(`INSERT OR IGNORE INTO ${t} (${cols.join(',')}) VALUES (${vals.join(',')});`);
      }
      lines.push('');
    }

    return new NextResponse(lines.join('\n'), {
      status: 200,
      headers: {
        'Content-Type': 'application/sql; charset=utf-8',
        'Content-Disposition': `attachment; filename="bkm-backup-${stamp}.sql"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('Backup error:', err);
    return NextResponse.json({ error: 'Gagal membuat backup database.' }, { status: 500 });
  }
}
