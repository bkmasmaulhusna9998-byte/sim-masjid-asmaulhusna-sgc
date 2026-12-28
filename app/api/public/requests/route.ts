import { NextRequest, NextResponse } from 'next/server';
import { db, ensureDb } from '@/lib/db';
import { checkSameOrigin, logAudit } from '@/lib/auth';
import { firstZodError, publicRequestSchema } from '@/lib/validation';

export async function POST(request: NextRequest) {
  try {
    if (!(await checkSameOrigin(request))) {
      return NextResponse.json({ error: 'Origin tidak valid.' }, { status: 403 });
    }
    await ensureDb();

    const cfgRes = await db.execute('SELECT allow_service_submit FROM public_settings WHERE id=1');
    if (Number(cfgRes.rows[0]?.allow_service_submit ?? 1) !== 1) {
      return NextResponse.json({ error: 'Pengajuan layanan/aspirasi sedang ditutup sementara.' }, { status: 403 });
    }

    const parsed = publicRequestSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
    }

    const year = new Date().getFullYear();
    const rand = Math.floor(1000 + Math.random() * 9000);
    const prefix = parsed.data.request_type === 'layanan' ? 'REQ' : 'ASP';
    const ticketCode = `${prefix}-${year}-${rand}`;

    const d = parsed.data;
    const ins = await db.execute({
      sql: `INSERT INTO public_requests(ticket_code, request_type, category, requester_name, requester_phone, subject, message, status)
            VALUES(?,?,?,?,?,?,?,'menunggu')`,
      args: [ticketCode, d.request_type, d.category, d.requester_name, d.requester_phone, d.subject, d.message],
    });
    const id = Number(ins.lastInsertRowid);

    await logAudit({
      userId: null,
      action: 'PUBLIC_REQUEST_CREATE',
      resource: 'public_requests',
      recordId: id,
      details: { ticketCode, request_type: d.request_type, category: d.category },
    });

    return NextResponse.json({ ok: true, id, ticket_code: ticketCode }, { status: 201 });
  } catch (err) {
    console.error('Public request POST error:', err);
    return NextResponse.json({ error: 'Gagal mengirim permintaan.' }, { status: 500 });
  }
}
