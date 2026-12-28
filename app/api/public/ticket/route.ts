import { NextRequest, NextResponse } from 'next/server';
import { db, ensureDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await ensureDb();
    const code = request.nextUrl.searchParams.get('code')?.trim().toUpperCase() || '';
    if (!/^(REQ|ASP)-\d{4}-\d{4}$/.test(code)) {
      return NextResponse.json(
        { error: 'Format kode tiket tidak valid. Contoh: REQ-2026-1234 atau ASP-2026-1234.' },
        { status: 400 }
      );
    }

    const res = await db.execute({
      sql: `SELECT r.ticket_code, r.request_type, r.category, r.requester_name, r.subject, r.status, r.admin_reply, r.created_at, r.updated_at, u.name AS handled_by_name
            FROM public_requests r
            LEFT JOIN users u ON u.id = r.handled_by
            WHERE upper(r.ticket_code) = ?
            LIMIT 1`,
      args: [code],
    });

    if (res.rows.length === 0) {
      return NextResponse.json({ error: 'Kode tiket tidak ditemukan.' }, { status: 404 });
    }
    return NextResponse.json({ ticket: res.rows[0] });
  } catch (err) {
    console.error('Ticket lookup error:', err);
    return NextResponse.json({ error: 'Gagal melacak tiket.' }, { status: 500 });
  }
}
