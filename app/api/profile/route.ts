import { invalidatePublicCache } from '@/lib/public-data';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkSameOrigin, logAudit, requireApiUser } from '@/lib/auth';
import { canEditProfile } from '@/lib/permissions';
import { firstZodError, profileSchema } from '@/lib/validation';

export async function GET() {
  try {
    const { response } = await requireApiUser();
    if (response) return response;
    const r = await db.execute('SELECT * FROM mosque_profile WHERE id=1');
    return NextResponse.json({ data: r.rows[0] ?? null });
  } catch (err) {
    console.error('Profile GET error:', err);
    return NextResponse.json({ error: 'Gagal memuat profil masjid.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!canEditProfile(user!.role)) {
      return NextResponse.json({ error: 'Hanya Ketua / Super Admin yang dapat mengubah profil masjid.' }, { status: 403 });
    }
    if (!(await checkSameOrigin(request))) {
      return NextResponse.json({ error: 'Origin tidak valid' }, { status: 403 });
    }

    const parsed = profileSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
    }

    const d = parsed.data;
    await db.execute({
      sql: `UPDATE mosque_profile
            SET name=?, address=?, village=?, district=?, regency=?, province=?, phone=?, email=?, vision=?, mission=?, updated_at=CURRENT_TIMESTAMP
            WHERE id=1`,
      args: [d.name, d.address, d.village, d.district, d.regency, d.province, d.phone, d.email, d.vision, d.mission],
    });
    await logAudit({ userId: user!.id, action: 'PROFILE_UPDATE', resource: 'mosque_profile', recordId: 1, details: { name: d.name } });
    invalidatePublicCache(); return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Profile PATCH error:', err);
    return NextResponse.json({ error: 'Gagal menyimpan profil masjid.' }, { status: 500 });
  }
}
