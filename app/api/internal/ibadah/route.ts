import { invalidatePublicCache } from '@/lib/public-data';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkSameOrigin, logAudit, requireApiUser } from '@/lib/auth';
import { canManagePublicPortal } from '@/lib/permissions';
import { firstZodError, fridayScheduleSchema, kajianRutinSchema } from '@/lib/validation';
import { getOnlinePrayerTimes, getWibDateStr, PRAYER_CITIES } from '@/lib/prayer';

export async function GET(request: NextRequest) {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!canManagePublicPortal(user!.role)) {
      return NextResponse.json({ error: 'Tidak memiliki izin.' }, { status: 403 });
    }
    const refresh = request.nextUrl.searchParams.get('refresh') === '1';
    const today = getWibDateStr(0);
    const tomorrow = getWibDateStr(1);

    const [prayerToday, prayerTomorrow, fridays, kajians] = await Promise.all([
      getOnlinePrayerTimes({ dateStr: today, forceRefresh: refresh }),
      getOnlinePrayerTimes({ dateStr: tomorrow, forceRefresh: refresh }),
      db.execute('SELECT * FROM friday_schedules ORDER BY friday_date DESC LIMIT 50'),
      db.execute('SELECT * FROM kajian_rutin ORDER BY is_active DESC, id ASC'),
    ]);

    return NextResponse.json({
      cities: PRAYER_CITIES,
      prayerToday,
      prayerTomorrow,
      fridays: fridays.rows,
      kajians: kajians.rows,
    });
  } catch (err) {
    console.error('Internal ibadah GET error:', err);
    return NextResponse.json({ error: 'Gagal memuat data ibadah.' }, { status: 500 });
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

    if (kind === 'friday') {
      const parsed = fridayScheduleSchema.safeParse(body?.data);
      if (!parsed.success) return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
      const d = parsed.data;
      const ins = await db.execute({
        sql: `INSERT INTO friday_schedules(friday_date, khatib, imam, muadzin, bilal, theme, notes)
              VALUES(?,?,?,?,?,?,?)`,
        args: [d.friday_date, d.khatib, d.imam, d.muadzin, d.bilal, d.theme, d.notes],
      });
      await logAudit({ userId: user!.id, action: 'CREATE', resource: 'friday_schedules', recordId: Number(ins.lastInsertRowid), details: { friday_date: d.friday_date, khatib: d.khatib } });
      invalidatePublicCache(); return NextResponse.json({ ok: true, id: Number(ins.lastInsertRowid) }, { status: 201 });
    }

    if (kind === 'kajian') {
      const parsed = kajianRutinSchema.safeParse(body?.data);
      if (!parsed.success) return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
      const d = parsed.data;
      const ins = await db.execute({
        sql: `INSERT INTO kajian_rutin(title, ustadz, day_of_week, time_label, location, audience, description, auto_post_ig, is_active)
              VALUES(?,?,?,?,?,?,?,?,?)`,
        args: [d.title, d.ustadz, d.day_of_week, d.time_label, d.location, d.audience, d.description, d.auto_post_ig, d.is_active],
      });
      await logAudit({ userId: user!.id, action: 'CREATE', resource: 'kajian_rutin', recordId: Number(ins.lastInsertRowid), details: { title: d.title } });
      invalidatePublicCache(); return NextResponse.json({ ok: true, id: Number(ins.lastInsertRowid) }, { status: 201 });
    }

    return NextResponse.json({ error: 'Jenis data tidak valid.' }, { status: 400 });
  } catch (err) {
    console.error('Internal ibadah POST error:', err);
    return NextResponse.json({ error: 'Gagal menyimpan data ibadah.' }, { status: 500 });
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

    if (kind === 'friday') {
      const parsed = fridayScheduleSchema.safeParse(body?.data);
      if (!parsed.success) return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
      const d = parsed.data;
      await db.execute({
        sql: `UPDATE friday_schedules SET friday_date=?, khatib=?, imam=?, muadzin=?, bilal=?, theme=?, notes=? WHERE id=?`,
        args: [d.friday_date, d.khatib, d.imam, d.muadzin, d.bilal, d.theme, d.notes, id],
      });
      invalidatePublicCache(); return NextResponse.json({ ok: true });
    }

    if (kind === 'kajian') {
      const parsed = kajianRutinSchema.safeParse(body?.data);
      if (!parsed.success) return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
      const d = parsed.data;
      await db.execute({
        sql: `UPDATE kajian_rutin SET title=?, ustadz=?, day_of_week=?, time_label=?, location=?, audience=?, description=?, auto_post_ig=?, is_active=? WHERE id=?`,
        args: [d.title, d.ustadz, d.day_of_week, d.time_label, d.location, d.audience, d.description, d.auto_post_ig, d.is_active, id],
      });
      invalidatePublicCache(); return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Jenis pembaruan tidak valid.' }, { status: 400 });
  } catch (err) {
    console.error('Internal ibadah PATCH error:', err);
    return NextResponse.json({ error: 'Gagal memperbarui data ibadah.' }, { status: 500 });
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

    const tbl = kind === 'friday' ? 'friday_schedules' : kind === 'kajian' ? 'kajian_rutin' : '';
    if (!tbl) return NextResponse.json({ error: 'Tipe tidak valid.' }, { status: 400 });
    await db.execute({ sql: `DELETE FROM ${tbl} WHERE id=?`, args: [id] });
    invalidatePublicCache(); return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Internal ibadah DELETE error:', err);
    return NextResponse.json({ error: 'Gagal menghapus data.' }, { status: 500 });
  }
}
