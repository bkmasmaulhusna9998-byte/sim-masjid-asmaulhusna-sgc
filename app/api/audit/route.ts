import { NextRequest, NextResponse } from 'next/server';
import { db, type SqlArgs } from '@/lib/db';
import { requireApiUser } from '@/lib/auth';
import { canAccessAudit } from '@/lib/permissions';

export async function GET(request: NextRequest) {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!canAccessAudit(user!.role)) {
      return NextResponse.json({ error: 'Hanya Ketua, Super Admin, atau Pengawas yang dapat mengakses Audit Aktivitas.' }, { status: 403 });
    }

    const sp = request.nextUrl.searchParams;
    const action = sp.get('action')?.trim() || '';
    const resource = sp.get('resource')?.trim() || '';
    const where: string[] = [];
    const args: SqlArgs = [];

    if (action) {
      where.push('a.action = ?');
      args.push(action);
    }
    if (resource) {
      where.push('a.resource = ?');
      args.push(resource);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const r = await db.execute({
      sql: `SELECT a.id, u.name AS user_name, u.role AS user_role, a.action, a.resource, a.record_id, a.details, a.ip_address, a.created_at
            FROM audit_logs a
            LEFT JOIN users u ON u.id = a.user_id
            ${whereSql}
            ORDER BY a.id DESC
            LIMIT 400`,
      args,
    });
    return NextResponse.json({ data: r.rows });
  } catch (err) {
    console.error('Audit GET error:', err);
    return NextResponse.json({ error: 'Gagal memuat log audit.' }, { status: 500 });
  }
}
