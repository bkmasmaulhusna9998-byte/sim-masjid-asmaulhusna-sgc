import { ImageResponse } from 'next/og';
import { NextRequest, NextResponse } from 'next/server';
import { db, ensureDb } from '@/lib/db';
import { getDailyIgDesign } from '@/lib/ig-designs';
import { formatIndonesianFullDate, getOnlinePrayerTimes, getWibDateStr } from '@/lib/prayer';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const type = (sp.get('type') || 'sholat').toLowerCase();

    if (type === 'kas' || !['sholat', 'kajian', 'program', 'umkm'].includes(type)) {
      return NextResponse.json(
        { error: 'Jenis poster tidak diizinkan. Transparansi kas hanya tersedia di website.' },
        { status: 403 }
      );
    }

    await ensureDb();
    const cfgRes = await db.execute('SELECT portal_title, ig_handle FROM public_settings WHERE id=1');
    const mosqueTitle = String(cfgRes.rows[0]?.portal_title || 'MASJID ASMAUL HUSNA');
    const igHandle = String(cfgRes.rows[0]?.ig_handle || '@masjidasmaulhusna');

    if (type === 'sholat') {
      const dateStr = sp.get('date') || getWibDateStr(1);
      const dayFromDate = Number(dateStr.slice(8, 10)) || 1;
      const dayParam = Number(sp.get('day') || dayFromDate);
      const theme = getDailyIgDesign(dayParam);
      const prayer = await getOnlinePrayerTimes({ dateStr });
      const fullDate = formatIndonesianFullDate(prayer.date_str);

      const slots = [
        { label: 'IMSAK', time: prayer.imsak },
        { label: 'SUBUH', time: prayer.subuh },
        { label: 'DZUHUR', time: prayer.dzuhur },
        { label: 'ASHAR', time: prayer.ashar },
        { label: 'MAGHRIB', time: prayer.maghrib },
        { label: 'ISYA', time: prayer.isya },
      ];

      const isArch = theme.layout === 'classic-arch' || theme.layout === 'royal-frame';
      const cardRadius = theme.layout === 'minimal-pill' ? 42 : isArch ? 52 : 34;

      return new ImageResponse(
        (
          <div
            style={{
              width: '1080px',
              height: '1920px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              padding: '96px 76px',
              backgroundImage: `linear-gradient(155deg, ${theme.bgStart} 0%, ${theme.bgEnd} 100%)`,
              color: theme.textPrimary,
              fontFamily: 'sans-serif',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '14px 32px',
                  borderRadius: '999px',
                  backgroundColor: theme.accent,
                  color: theme.accentText,
                  fontSize: '26px',
                  fontWeight: 800,
                  letterSpacing: '3px',
                }}
              >
                {`JADWAL SHOLAT • DESAIN #${String(theme.day).padStart(2, '0')}`}
              </div>
              <div style={{ fontSize: '60px', fontWeight: 900, marginTop: '34px', letterSpacing: '1px' }}>
                {mosqueTitle}
              </div>
              <div style={{ fontSize: '34px', color: theme.textMuted, marginTop: '14px', fontWeight: 600 }}>
                {`${fullDate} • ${prayer.city_name}`}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: theme.surface,
                border: `3px solid ${theme.border}`,
                borderRadius: `${cardRadius}px`,
                padding: '50px 54px',
                gap: '24px',
              }}
            >
              {slots.map((s, idx) => (
                <div
                  key={s.label}
                  style={{
                    display: 'flex',
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '22px 32px',
                    borderRadius: '26px',
                    backgroundColor: idx === 1 || idx === 4 ? theme.accent : 'rgba(128,128,128,0.12)',
                    color: idx === 1 || idx === 4 ? theme.accentText : theme.textPrimary,
                  }}
                >
                  <span style={{ fontSize: '34px', fontWeight: 800, letterSpacing: '3px' }}>{s.label}</span>
                  <span style={{ fontSize: '46px', fontWeight: 900 }}>{`${s.time} WIB`}</span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '20px' }}>
              <div
                style={{
                  fontSize: '30px',
                  fontStyle: 'italic',
                  color: theme.textPrimary,
                  lineHeight: 1.45,
                  padding: '0 24px',
                }}
              >
                {`"${theme.quote}"`}
              </div>
              <div style={{ fontSize: '26px', fontWeight: 700, color: theme.textMuted }}>
                {`${igHandle} • Sumber Resmi Kemenag RI`}
              </div>
            </div>
          </div>
        ),
        { width: 1080, height: 1920 }
      );
    }

    if (type === 'kajian') {
      const id = Number(sp.get('id') || 0);
      const res = id
        ? await db.execute({ sql: 'SELECT * FROM kajian_rutin WHERE id=? LIMIT 1', args: [id] })
        : await db.execute('SELECT * FROM kajian_rutin WHERE is_active=1 ORDER BY id ASC LIMIT 1');
      const k = res.rows[0];
      const title = String(k?.title || 'Kajian & Ngaji Rutinan');
      const ustadz = String(k?.ustadz || 'Ustadz Pengajar Masjid');
      const schedule = `${String(k?.day_of_week || 'Ahad')} • ${String(k?.time_label || "Ba'da Subuh")}`;
      const location = String(k?.location || 'Ruang Utama Masjid Asmaul Husna');
      const audience = String(k?.audience || 'Terbuka untuk Umum');
      const desc = String(k?.description || 'Mari hadiri majelis ilmu untuk mempererat ukhuwah dan menambah keberkahan.');

      return new ImageResponse(
        (
          <div
            style={{
              width: '1080px',
              height: '1920px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              padding: '100px 80px',
              backgroundImage: 'linear-gradient(160deg, #0E2618 0%, #1C432A 55%, #2D5D3E 100%)',
              color: '#FAF5EB',
              fontFamily: 'sans-serif',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
              <div style={{ display: 'flex', padding: '14px 36px', borderRadius: '999px', backgroundColor: '#E8D29B', color: '#0E2618', fontSize: '28px', fontWeight: 900, letterSpacing: '3px' }}>
                INFO NGAJI RUTINAN
              </div>
              <div style={{ fontSize: '42px', fontWeight: 800, color: '#E8D29B', marginTop: '30px' }}>{mosqueTitle}</div>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: 'rgba(255,255,255,0.09)',
                border: '3px solid rgba(232,210,155,0.5)',
                borderRadius: '48px',
                padding: '64px 56px',
                gap: '32px',
              }}
            >
              <div style={{ fontSize: '62px', fontWeight: 900, lineHeight: 1.2, color: '#FFFFFF' }}>{title}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '28px 34px', borderRadius: '28px', backgroundColor: '#FAF5EB', color: '#142F1E' }}>
                <div style={{ fontSize: '26px', fontWeight: 700, color: '#8A6E2F' }}>BERSAMA PEMATERI</div>
                <div style={{ fontSize: '42px', fontWeight: 900 }}>{ustadz}</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '34px', color: '#E8DEC8' }}>
                <div>{`Waktu: ${schedule}`}</div>
                <div>{`Tempat: ${location}`}</div>
                <div>{`Peserta: ${audience}`}</div>
              </div>
              <div style={{ fontSize: '30px', lineHeight: 1.5, color: '#FAF5EB', opacity: 0.9 }}>{desc}</div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
              <div style={{ fontSize: '30px', fontWeight: 800, color: '#E8D29B' }}>Ajak Keluarga &amp; Tetangga</div>
              <div style={{ fontSize: '26px', color: '#D6CEBC' }}>{igHandle}</div>
            </div>
          </div>
        ),
        { width: 1080, height: 1920 }
      );
    }

    const id = Number(sp.get('id') || 0);
    const adRes = id
      ? await db.execute({ sql: 'SELECT * FROM public_ads WHERE id=? LIMIT 1', args: [id] })
      : await db.execute({
          sql: `SELECT * FROM public_ads WHERE ad_group=? AND status='approved' ORDER BY sort_order ASC, id DESC LIMIT 1`,
          args: [type === 'umkm' ? 'umkm' : 'program'],
        });
    const ad = adRes.rows[0];
    const isUmkm = type === 'umkm';
    const title = String(ad?.title || (isUmkm ? 'Bantu UMKM Warga SGC' : 'Program Masjid Asmaul Husna'));
    const subtitle = String(ad?.subtitle || (isUmkm ? 'Usaha Halal Jamaah & Warga SGC' : 'Program Syiar & Kemakmuran Masjid'));
    const desc = String(ad?.description || 'Informasi resmi dari website Masjid Asmaul Husna.');
    const priceLabel = String(ad?.price_label || '');
    const contactName = String(ad?.contact_name || 'Pengurus BKM');
    const isJb = Number(ad?.is_jumat_berkah ?? 0) === 1;
    const jbTarget = Number(ad?.jb_target_porsi ?? 0);
    const jbDone = Number(ad?.jb_terkumpul_porsi ?? 0);

    return new ImageResponse(
      (
        <div
          style={{
            width: '1080px',
            height: '1920px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '100px 80px',
            backgroundImage: isUmkm
              ? 'linear-gradient(160deg, #FAF5EB 0%, #EADAB9 100%)'
              : 'linear-gradient(160deg, #0E2618 0%, #1C432A 60%, #4A4329 100%)',
            color: isUmkm ? '#132E1D' : '#FAF5EB',
            fontFamily: 'sans-serif',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
            <div
              style={{
                display: 'flex',
                padding: '16px 38px',
                borderRadius: '999px',
                backgroundColor: isUmkm ? '#1C432A' : '#E8D29B',
                color: isUmkm ? '#F3E5BE' : '#0E2618',
                fontSize: '28px',
                fontWeight: 900,
                letterSpacing: '3px',
              }}
            >
              {isUmkm ? 'BANTU UMKM WARGA SGC' : isJb ? 'PROGRAM JUMAT BERKAH' : 'PROGRAM & PHBI MASJID'}
            </div>
            <div style={{ fontSize: '40px', fontWeight: 800, marginTop: '28px', opacity: 0.9 }}>{mosqueTitle}</div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: isUmkm ? '#FFFFFF' : 'rgba(255,255,255,0.09)',
              border: `3px solid ${isUmkm ? '#C3AB74' : 'rgba(232,210,155,0.5)'}`,
              borderRadius: '48px',
              padding: '64px 56px',
              gap: '28px',
            }}
          >
            <div style={{ fontSize: '60px', fontWeight: 900, lineHeight: 1.2 }}>{title}</div>
            <div style={{ fontSize: '34px', fontWeight: 700, color: isUmkm ? '#8A6E2F' : '#E8D29B' }}>{subtitle}</div>
            {priceLabel && (
              <div
                style={{
                  display: 'flex',
                  alignSelf: 'flex-start',
                  padding: '14px 32px',
                  borderRadius: '999px',
                  backgroundColor: isUmkm ? '#EBF4EE' : '#E8D29B',
                  color: '#0E2618',
                  fontSize: '32px',
                  fontWeight: 900,
                }}
              >
                {priceLabel}
              </div>
            )}
            {isJb && jbTarget > 0 && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  padding: '28px',
                  borderRadius: '28px',
                  backgroundColor: 'rgba(232,210,155,0.16)',
                  border: '2px solid rgba(232,210,155,0.5)',
                }}
              >
                <div style={{ fontSize: '30px', fontWeight: 800, color: '#E8D29B' }}>
                  {`Progres Pekan Ini: ${jbDone} / ${jbTarget} Porsi Terkumpul`}
                </div>
              </div>
            )}
            <div style={{ fontSize: '32px', lineHeight: 1.55, opacity: 0.92 }}>{desc.slice(0, 320)}</div>
            <div style={{ fontSize: '28px', fontWeight: 700, opacity: 0.85 }}>
              {isUmkm ? `Kontak Pemilik: ${contactName} (Cek WA di Website Masjid)` : `Koordinator: ${contactName}`}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
            <div style={{ fontSize: '30px', fontWeight: 800 }}>
              {isUmkm ? 'Yuk Lariskan Usaha Tetangga & Jamaah SGC!' : 'Info Lengkap di Website Masjid Asmaul Husna'}
            </div>
            <div style={{ fontSize: '26px', opacity: 0.8 }}>{igHandle}</div>
          </div>
        </div>
      ),
      { width: 1080, height: 1920 }
    );
  } catch (err) {
    console.error('IG render error:', err);
    return NextResponse.json({ error: 'Gagal membuat gambar Story Instagram.' }, { status: 500 });
  }
}
