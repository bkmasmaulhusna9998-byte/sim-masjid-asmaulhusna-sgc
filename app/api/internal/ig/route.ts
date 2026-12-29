import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkSameOrigin, logAudit, requireApiUser } from '@/lib/auth';
import { canManagePublicPortal } from '@/lib/permissions';
import { getPublicAppUrl, isInstagramConfigured, publishInstagramStory, type IgPostType } from '@/lib/instagram';
import { formatIndonesianFullDate, getOnlinePrayerTimes, getWibDateStr } from '@/lib/prayer';

export async function GET() {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!canManagePublicPortal(user!.role)) {
      return NextResponse.json({ error: 'Tidak memiliki izin.' }, { status: 403 });
    }
    const logs = await db.execute('SELECT * FROM ig_post_logs ORDER BY id DESC LIMIT 40');
    return NextResponse.json({
      configured: isInstagramConfigured(),
      appUrl: getPublicAppUrl(),
      tomorrow: getWibDateStr(1),
      logs: logs.rows,
    });
  } catch (err) {
    console.error('Internal IG GET error:', err);
    return NextResponse.json({ error: 'Gagal memuat log Instagram.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!canManagePublicPortal(user!.role)) {
      return NextResponse.json({ error: 'Tidak memiliki izin.' }, { status: 403 });
    }
    if (!(await checkSameOrigin(request))) {
      return NextResponse.json({ error: 'Origin tidak valid.' }, { status: 403 });
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const postType = String(body?.postType || 'sholat') as IgPostType;
    if (!['sholat', 'kajian', 'program', 'umkm'].includes(postType)) {
      return NextResponse.json({ error: 'Transparansi kas dilarang diposting ke Instagram.' }, { status: 403 });
    }

    const baseUrl = getPublicAppUrl();
    const targetDate = String(body?.date || getWibDateStr(1));
    const designDay = Math.max(1, Math.min(30, Number(body?.day || Number(targetDate.slice(8, 10)) || 1)));
    const refId = body?.refId ? Number(body.refId) : null;

    let imageUrl = '';
    let caption = '';

    if (postType === 'sholat') {
      const prayer = await getOnlinePrayerTimes({ dateStr: targetDate });
      imageUrl = `${baseUrl}/api/ig/render?type=sholat&date=${encodeURIComponent(targetDate)}&day=${designDay}`;
      caption = `Jadwal Sholat ${formatIndonesianFullDate(targetDate)} (${prayer.city_name}) — Subuh ${prayer.subuh}, Dzuhur ${prayer.dzuhur}, Ashar ${prayer.ashar}, Maghrib ${prayer.maghrib}, Isya ${prayer.isya} WIB.`;
    } else {
      imageUrl = `${baseUrl}/api/ig/render?type=${postType}${refId ? `&id=${refId}` : ''}`;
      caption = String(body?.caption || `Info ${postType.toUpperCase()} Masjid Asmaul Husna`);
    }

    const pub = await publishInstagramStory({
      postType,
      refId,
      targetDate,
      designDay,
      imageUrl,
      caption,
    });

    await logAudit({
      userId: user!.id,
      action: 'IG_PUBLISH',
      resource: 'ig_post_logs',
      recordId: refId,
      details: { postType, status: pub.status, designDay },
    });

    return NextResponse.json(pub, { status: pub.ok ? 200 : 202 });
  } catch (err) {
    console.error('Internal IG POST error:', err);
    return NextResponse.json({ error: 'Gagal memproses auto-post Instagram.' }, { status: 500 });
  }
}
