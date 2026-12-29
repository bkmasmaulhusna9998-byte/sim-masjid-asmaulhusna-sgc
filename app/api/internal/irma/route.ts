import { invalidatePublicCache } from '@/lib/public-data';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkSameOrigin, logAudit, requireApiUser } from '@/lib/auth';
import { canManagePublicPortal } from '@/lib/permissions';
import { firstZodError, irmaMemberSchema, irmaProgramSchema } from '@/lib/validation';

export async function GET() {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!canManagePublicPortal(user!.role)) return NextResponse.json({ error: 'Tidak memiliki izin.' }, { status: 403 });

    const [members, programs] = await Promise.all([
      db.execute('SELECT * FROM irma_members ORDER BY sort_order ASC, id ASC'),
      db.execute('SELECT * FROM irma_programs ORDER BY sort_order ASC, id ASC'),
    ]);
    return NextResponse.json({ members: members.rows, programs: programs.rows });
  } catch (err) {
    console.error('Internal IRMA GET error:', err);
    return NextResponse.json({ error: 'Gagal memuat data IRMA.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!canManagePublicPortal(user!.role)) return NextResponse.json({ error: 'Tidak memiliki izin.' }, { status: 403 });
    if (!(await checkSameOrigin(request))) return NextResponse.json({ error: 'Origin tidak valid.' }, { status: 403 });

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const kind = String(body?.kind || '');

    if (kind === 'member') {
      const parsed = irmaMemberSchema.safeParse(body?.data);
      if (!parsed.success) return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
      const d = parsed.data;
      const ins = await db.execute({
        sql: `INSERT INTO irma_members(full_name, position, bidang, phone, instagram, photo_url, sort_order, status)
              VALUES(?,?,?,?,?,?,?,?)`,
        args: [d.full_name, d.position, d.bidang, d.phone, d.instagram, d.photo_url, d.sort_order, d.status],
      });
      await logAudit({ userId: user!.id, action: 'CREATE', resource: 'irma_members', recordId: Number(ins.lastInsertRowid), details: { full_name: d.full_name } });
      invalidatePublicCache(); return NextResponse.json({ ok: true, id: Number(ins.lastInsertRowid) }, { status: 201 });
    }

    if (kind === 'program') {
      const parsed = irmaProgramSchema.safeParse(body?.data);
      if (!parsed.success) return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
      const d = parsed.data;
      const ins = await db.execute({
        sql: `INSERT INTO irma_programs(title, schedule_label, category, description, status, sort_order)
              VALUES(?,?,?,?,?,?)`,
        args: [d.title, d.schedule_label, d.category, d.description, d.status, d.sort_order],
      });
      await logAudit({ userId: user!.id, action: 'CREATE', resource: 'irma_programs', recordId: Number(ins.lastInsertRowid), details: { title: d.title } });
      invalidatePublicCache(); return NextResponse.json({ ok: true, id: Number(ins.lastInsertRowid) }, { status: 201 });
    }

    return NextResponse.json({ error: 'Tipe IRMA tidak valid.' }, { status: 400 });
  } catch (err) {
    console.error('Internal IRMA POST error:', err);
    return NextResponse.json({ error: 'Gagal menyimpan data IRMA.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!canManagePublicPortal(user!.role)) return NextResponse.json({ error: 'Tidak memiliki izin.' }, { status: 403 });
    if (!(await checkSameOrigin(request))) return NextResponse.json({ error: 'Origin tidak valid.' }, { status: 403 });

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const kind = String(body?.kind || '');
    const id = Number(body?.id);
    if (!Number.isSafeInteger(id) || id < 1) return NextResponse.json({ error: 'ID tidak valid.' }, { status: 400 });

    if (kind === 'member') {
      const parsed = irmaMemberSchema.safeParse(body?.data);
      if (!parsed.success) return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
      const d = parsed.data;
      await db.execute({
        sql: `UPDATE irma_members SET full_name=?, position=?, bidang=?, phone=?, instagram=?, photo_url=?, sort_order=?, status=? WHERE id=?`,
        args: [d.full_name, d.position, d.bidang, d.phone, d.instagram, d.photo_url, d.sort_order, d.status, id],
      });
      invalidatePublicCache(); return NextResponse.json({ ok: true });
    }

    if (kind === 'program') {
      const parsed = irmaProgramSchema.safeParse(body?.data);
      if (!parsed.success) return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
      const d = parsed.data;
      await db.execute({
        sql: `UPDATE irma_programs SET title=?, schedule_label=?, category=?, description=?, status=?, sort_order=? WHERE id=?`,
        args: [d.title, d.schedule_label, d.category, d.description, d.status, d.sort_order, id],
      });
      invalidatePublicCache(); return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Tipe IRMA tidak valid.' }, { status: 400 });
  } catch (err) {
    console.error('Internal IRMA PATCH error:', err);
    return NextResponse.json({ error: 'Gagal memperbarui data IRMA.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!canManagePublicPortal(user!.role)) return NextResponse.json({ error: 'Tidak memiliki izin.' }, { status: 403 });
    if (!(await checkSameOrigin(request))) return NextResponse.json({ error: 'Origin tidak valid.' }, { status: 403 });

    const kind = request.nextUrl.searchParams.get('kind') || '';
    const id = Number(request.nextUrl.searchParams.get('id'));
    if (!Number.isSafeInteger(id) || id < 1) return NextResponse.json({ error: 'ID tidak valid.' }, { status: 400 });

    const tbl = kind === 'member' ? 'irma_members' : kind === 'program' ? 'irma_programs' : '';
    if (!tbl) return NextResponse.json({ error: 'Tipe tidak valid.' }, { status: 400 });
    await db.execute({ sql: `DELETE FROM ${tbl} WHERE id=?`, args: [id] });
    invalidatePublicCache(); return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Internal IRMA DELETE error:', err);
    return NextResponse.json({ error: 'Gagal menghapus data IRMA.' }, { status: 500 });
  }
}
