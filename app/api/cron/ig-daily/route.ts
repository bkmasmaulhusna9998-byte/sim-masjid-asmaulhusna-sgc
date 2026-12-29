import { NextRequest, NextResponse } from 'next/server';
import { db, ensureDb } from '@/lib/db';
import { getPublicAppUrl, publishInstagramStory } from '@/lib/instagram';
import { formatIndonesianFullDate, getIndonesianDayName, getOnlinePrayerTimes, getWibDateStr } from '@/lib/prayer';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET?.trim();
    if (cronSecret) {
      const auth = request.headers.get('authorization');
      if (auth !== `Bearer ${cronSecret}`) {
        return NextResponse.json({ error: 'Unauthorized cron call.' }, { status: 401 });
      }
    }

    await ensureDb();
    const cfgRes = await db.execute('SELECT * FROM public_settings WHERE id=1');
    const cfg = cfgRes.rows[0];
    const baseUrl = getPublicAppUrl();
    const tomorrow = getWibDateStr(1);
    const tomorrowDayNum = ((Number(tomorrow.slice(8, 10)) - 1) % 30) + 1;
    const tomorrowDayName = getIndonesianDayName(tomorrow);
    const results: Record<string, unknown>[] = [];

    if (Number(cfg?.ig_auto_sholat ?? 1) === 1) {
      const exists = await db.execute({
        sql: `SELECT id FROM ig_post_logs WHERE post_type='sholat' AND target_date=? AND status='published' LIMIT 1`,
        args: [tomorrow],
      });
      if (exists.rows.length === 0) {
        const prayer = await getOnlinePrayerTimes({ dateStr: tomorrow, forceRefresh: true });
        const imgUrl = `${baseUrl}/api/ig/render?type=sholat&date=${tomorrow}&day=${tomorrowDayNum}`;
        const caption = `Jadwal Sholat ${formatIndonesianFullDate(tomorrow)} (${prayer.city_name}): Subuh ${prayer.subuh}, Dzuhur ${prayer.dzuhur}, Ashar ${prayer.ashar}, Maghrib ${prayer.maghrib}, Isya ${prayer.isya} WIB.`;
        const pub = await publishInstagramStory({
          postType: 'sholat',
          targetDate: tomorrow,
          designDay: tomorrowDayNum,
          imageUrl: imgUrl,
          caption,
        });
        results.push({ type: 'sholat', date: tomorrow, designDay: tomorrowDayNum, ...pub });
      }
    }

    if (Number(cfg?.ig_auto_kajian ?? 1) === 1) {
      const kajianRes = await db.execute({
        sql: `SELECT * FROM kajian_rutin WHERE is_active=1 AND auto_post_ig=1 AND day_of_week=?`,
        args: [tomorrowDayName],
      });
      for (const k of kajianRes.rows) {
        const kid = Number(k.id);
        const dup = await db.execute({
          sql: `SELECT id FROM ig_post_logs WHERE post_type='kajian' AND ref_id=? AND target_date=? AND status='published' LIMIT 1`,
          args: [kid, tomorrow],
        });
        if (dup.rows.length > 0) continue;
        const imgUrl = `${baseUrl}/api/ig/render?type=kajian&id=${kid}`;
        const caption = `Info Ngaji Rutinan Besok (${tomorrowDayName}): ${String(k.title)} bersama ${String(k.ustadz)} pukul ${String(k.time_label)} di ${String(k.location)}.`;
        const pub = await publishInstagramStory({
          postType: 'kajian',
          refId: kid,
          targetDate: tomorrow,
          designDay: tomorrowDayNum,
          imageUrl: imgUrl,
          caption,
        });
        results.push({ type: 'kajian', id: kid, ...pub });
      }
    }

    for (const grp of ['program', 'umkm'] as const) {
      const enabled = grp === 'program' ? Number(cfg?.ig_auto_program ?? 1) === 1 : Number(cfg?.ig_auto_umkm ?? 1) === 1;
      if (!enabled) continue;
      const adRes = await db.execute({
        sql: `SELECT a.*
              FROM public_ads a
              WHERE a.ad_group=? AND a.status='approved' AND COALESCE(a.auto_post_ig, 1)=1
                AND NOT EXISTS (
                  SELECT 1 FROM ig_post_logs l
                  WHERE l.post_type=? AND l.ref_id=a.id AND l.status='published'
                )
              ORDER BY a.id DESC
              LIMIT 2`,
        args: [grp, grp],
      });
      for (const a of adRes.rows) {
        const aid = Number(a.id);
        const imgUrl = `${baseUrl}/api/ig/render?type=${grp}&id=${aid}`;
        const caption = `${grp === 'umkm' ? 'Bantu UMKM Warga SGC' : 'Program Masjid'}: ${String(a.title)} — ${String(a.subtitle || '')}`;
        const pub = await publishInstagramStory({
          postType: grp,
          refId: aid,
          targetDate: tomorrow,
          designDay: tomorrowDayNum,
          imageUrl: imgUrl,
          caption,
        });
        results.push({ type: grp, id: aid, ...pub });
      }
    }

    return NextResponse.json({ ok: true, date: tomorrow, count: results.length, results });
  } catch (err) {
    console.error('IG daily cron error:', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Cron gagal.' }, { status: 500 });
  }
}
