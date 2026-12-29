'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import CloudPortrait from '@/components/cloud-portrait';
import RoundedSelect from '@/components/rounded-select';
import { useToast } from '@/components/toast-provider';
import { formatDateTimeWib, formatRupiah, formatTanggal, isSafeHttpUrl } from '@/lib/format';
import type { SessionUser } from '@/lib/auth';

type PublicAd = {
  id: number;
  ad_group: 'program' | 'umkm';
  category: string;
  title: string;
  subtitle: string;
  description: string;
  price_label: string;
  contact_name: string;
  contact_wa: string;
  image_url: string;
  badge_label: string;
  cta_url: string;
  sort_order: number;
  is_jumat_berkah: number;
  jb_target_porsi: number;
  jb_terkumpul_porsi: number;
  created_at: string;
};

type PublicComment = {
  id: number;
  ad_id: number;
  author_name: string;
  message: string;
  is_official: number;
  created_at: string;
};

type PrayerTimes = {
  date_str: string;
  city_name: string;
  imsak: string;
  subuh: string;
  dzuhur: string;
  ashar: string;
  maghrib: string;
  isya: string;
  source: string;
};

type FridayRow = {
  id: number;
  friday_date: string;
  khatib: string;
  imam: string;
  muadzin: string;
  bilal: string;
  theme: string;
};

type KajianRow = {
  id: number;
  title: string;
  ustadz: string;
  day_of_week: string;
  time_label: string;
  location: string;
  audience: string;
  description: string;
};

type OfficerRow = {
  id: number;
  full_name: string;
  position: string;
  bidang?: string;
  instagram?: string;
  photo_url?: string;
};

type IrmaProgramRow = {
  id: number;
  title: string;
  schedule_label: string;
  category: string;
  description: string;
  status: string;
};

type PublicSettings = {
  portal_title: string;
  portal_subtitle: string;
  show_kas_public: number;
  allow_umkm_submit: number;
  allow_comments: number;
  prayer_city: string;
  infaq_bank: string;
  infaq_rekening: string;
  infaq_atas_nama: string;
  qris_url: string;
  ig_handle: string;
  irma_name: string;
  irma_tagline: string;
  irma_instagram_url: string;
  irma_whatsapp_url: string;
};

type PublicPayload = {
  profile: Record<string, string> | null;
  settings: PublicSettings;
  needsSetup: boolean;
  prayerTimes: PrayerTimes;
  fridaySchedules: FridayRow[];
  kajianRutin: KajianRow[];
  programAds: PublicAd[];
  umkmAds: PublicAd[];
  comments: PublicComment[];
  bkmMembers: OfficerRow[];
  irmaMembers: OfficerRow[];
  irmaPrograms: IrmaProgramRow[];
  kas: {
    saldo: number;
    total_income: number;
    total_expense: number;
    accounts: { id: number; name: string; account_type: string; balance: number }[];
    monthly: { ym: string; inVal: number; outVal: number }[];
  } | null;
};

function compressPosterImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar valid.'));
      img.onload = () => {
        const W = 720;
        const H = 405;
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas tidak didukung browser.'));
        const ratio = img.width / img.height;
        const target = W / H;
        let sx = 0, sy = 0, sw = img.width, sh = img.height;
        if (ratio > target) {
          sw = img.height * target;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / target;
          sy = (img.height - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function computeNextPrayer(p?: PrayerTimes): { key: string; name: string; countdown: string } {
  if (!p) return { key: 'maghrib', name: 'Maghrib', countdown: '' };
  const list = [
    { key: 'subuh', name: 'Subuh', t: p.subuh || '04:22' },
    { key: 'dzuhur', name: 'Dzuhur', t: p.dzuhur || '11:55' },
    { key: 'ashar', name: 'Ashar', t: p.ashar || '15:18' },
    { key: 'maghrib', name: 'Maghrib', t: p.maghrib || '18:04' },
    { key: 'isya', name: 'Isya', t: p.isya || '19:19' },
  ];
  let nowMins = 0;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date());
    const hh = Number(parts.find((x) => x.type === 'hour')?.value ?? 0);
    const mm = Number(parts.find((x) => x.type === 'minute')?.value ?? 0);
    nowMins = hh * 60 + mm;
  } catch {
    const d = new Date();
    nowMins = d.getHours() * 60 + d.getMinutes();
  }
  for (const item of list) {
    const [h, m] = item.t.split(':').map(Number);
    const target = (h || 0) * 60 + (m || 0);
    if (target > nowMins) {
      const diff = target - nowMins;
      const dh = Math.floor(diff / 60);
      const dm = diff % 60;
      return {
        key: item.key,
        name: item.name,
        countdown: dh > 0 ? `${dh} jam ${dm} menit lagi` : `${dm} menit lagi`,
      };
    }
  }
  const [sh, sm] = list[0].t.split(':').map(Number);
  const diff = 24 * 60 - nowMins + ((sh || 4) * 60 + (sm || 22));
  return {
    key: 'subuh',
    name: 'Subuh',
    countdown: `${Math.floor(diff / 60)} jam ${diff % 60} menit lagi`,
  };
}

export default function PublicPortal({
  loggedUser,
  initialData = null,
  initialError = '',
}: {
  loggedUser: SessionUser | null;
  initialData?: PublicPayload | null;
  initialError?: string;
}) {
  const { notify } = useToast();
  const [data, setData] = useState<PublicPayload | null>(initialData);
  const [loading, setLoading] = useState(!initialData && !initialError);
  const [loadError, setLoadError] = useState(initialError);
  const [umkmCat, setUmkmCat] = useState('SEMUA');
  const [selectedAd, setSelectedAd] = useState<PublicAd | null>(null);

  const [commentAuthor, setCommentAuthor] = useState('');
  const [commentMsg, setCommentMsg] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  const [showUmkmModal, setShowUmkmModal] = useState(false);
  const [umkmForm, setUmkmForm] = useState({
    category: 'Kuliner',
    title: '',
    subtitle: '',
    description: '',
    price_label: '',
    contact_name: '',
    contact_wa: '',
    image_url: '',
  });
  const [submittingUmkm, setSubmittingUmkm] = useState(false);

  async function loadPublic() {
    setLoadError('');
    try {
      const r = await fetch('/api/public', { cache: 'no-store' });
      const d = await r.json();
      if (r.ok) {
        setData(d as PublicPayload);
      } else {
        setLoadError(String(d.error || 'Gagal memuat data portal masjid.'));
      }
    } catch {
      setLoadError('Tidak dapat terhubung ke server API.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!initialData && !initialError) {
      void loadPublic();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const settings = data?.settings;
  const prayer = data?.prayerTimes;
  const nextPrayer = useMemo(() => computeNextPrayer(prayer), [prayer]);
  const nextFriday = data?.fridaySchedules?.[0] ?? null;

  const umkmCategories = useMemo(() => {
    const set = new Set<string>();
    for (const ad of data?.umkmAds ?? []) set.add(ad.category);
    return ['SEMUA', ...Array.from(set)];
  }, [data?.umkmAds]);

  const filteredUmkm = useMemo(() => {
    const list = data?.umkmAds ?? [];
    if (umkmCat === 'SEMUA') return list;
    return list.filter((x) => x.category === umkmCat);
  }, [data?.umkmAds, umkmCat]);

  const commentsByAd = useMemo(() => {
    const map = new Map<number, PublicComment[]>();
    for (const c of data?.comments ?? []) {
      const arr = map.get(c.ad_id) ?? [];
      arr.push(c);
      map.set(c.ad_id, arr);
    }
    return map;
  }, [data?.comments]);

  async function handlePostComment(e: FormEvent) {
    e.preventDefault();
    if (!selectedAd) return;
    setPostingComment(true);
    try {
      const r = await fetch('/api/public/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ad_id: selectedAd.id, author_name: commentAuthor, message: commentMsg }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Gagal mengirim komentar.');
      setCommentMsg('');
      notify('Komentar Anda telah ditambahkan.', 'success');
      await loadPublic();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengirim komentar.', 'error');
    } finally {
      setPostingComment(false);
    }
  }

  async function handleUmkmSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmittingUmkm(true);
    try {
      const r = await fetch('/api/public/ads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(umkmForm),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Gagal mengajukan iklan.');
      setUmkmForm({
        category: 'Kuliner',
        title: '',
        subtitle: '',
        description: '',
        price_label: '',
        contact_name: '',
        contact_wa: '',
        image_url: '',
      });
      setShowUmkmModal(false);
      notify(d.message || 'Pengajuan iklan UMKM masuk moderasi BKM.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengajukan iklan.', 'error');
    } finally {
      setSubmittingUmkm(false);
    }
  }

  if (loading) {
    return (
      <div className="pub-page" style={{ display: 'grid', placeItems: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <img src="/logo-bkm.png" alt="Logo BKM Asmaul Husna" style={{ width: 72, height: 72, borderRadius: 20, border: '2px solid #C3AB74', marginBottom: 10 }} />
          <p style={{ fontWeight: 800, color: '#1C432A', margin: 0 }}>Memuat MASJID ASMAUL HUSNA...</p>
        </div>
      </div>
    );
  }

  const portalTitle = settings?.portal_title || 'MASJID ASMAUL HUSNA';
  const portalSubtitle = settings?.portal_subtitle || 'Portal Warga & Informasi Resmi Masjid';
  const internalHref = loggedUser ? '/dashboard' : data?.needsSetup ? '/setup' : '/login';
  const maxBar = Math.max(1, ...(data?.kas?.monthly ?? []).flatMap((m) => [m.inVal, m.outVal]));

  return (
    <div className="pub-page">
      <header className="pub-topbar">
        <div className="pub-topbar-inner">
          <a href="#program" className="pub-brand">
            <img src="/logo-bkm.png" alt="Logo BKM Asmaul Husna" className="pub-logo" />
            <div style={{ minWidth: 0 }}>
              <div className="pub-brand-title">{portalTitle}</div>
              <div className="pub-brand-sub">{portalSubtitle}</div>
            </div>
          </a>

          <nav className="pub-nav-links" aria-label="Menu Portal Warga">
            <a href="#program">Program</a>
            <a href="#sholat">Sholat &amp; Kajian</a>
            <a href="#umkm">UMKM SGC</a>
            <a href="#irma">IRMA</a>
            <a href="#pengurus">Pengurus</a>
            {data?.kas && <a href="#kas">Kas Masjid</a>}
          </nav>

          <div className="actions">
            {data?.needsSetup && (
              <Link href="/setup" className="btn gold sm">⚙ Aktivasi Admin</Link>
            )}
            <Link href={internalHref} className="btn sm">
              {loggedUser ? `Panel (${loggedUser.name.split(' ')[0]})` : '🔒 Internal BKM'}
            </Link>
          </div>
        </div>
      </header>

      <main className="pub-container">
        {loadError && (
          <div className="alert error">
            <strong>Koneksi Database Belum Lengkap:</strong> {loadError}
          </div>
        )}

        {/* SECTION 1: IKLAN PROGRAM MASJID, PHBI & JUMAT BERKAH */}
        <section id="program">
          <div className="pub-sec-head">
            <div>
              <p className="pub-sec-eyebrow">● Program Resmi, PHBI &amp; Jumat Berkah</p>
              <h1 className="pub-sec-title">Program Masjid Asmaul Husna</h1>
            </div>
            <span className="pill gold">{data?.programAds?.length ?? 0} Program Aktif</span>
          </div>

          {(data?.programAds ?? []).length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 28 }}>
              <p className="muted">Belum ada poster program masjid yang ditayangkan.</p>
            </div>
          ) : (
            <div className="poster-strip-3">
              {(data?.programAds ?? []).map((ad, idx) => {
                const cCount = (commentsByAd.get(ad.id) ?? []).length;
                const isJb = Number(ad.is_jumat_berkah ?? 0) === 1 && Number(ad.jb_target_porsi ?? 0) > 0;
                const pct = isJb
                  ? Math.min(100, Math.round((Number(ad.jb_terkumpul_porsi ?? 0) / Math.max(1, Number(ad.jb_target_porsi ?? 1))) * 100))
                  : 0;

                return (
                  <button key={ad.id} type="button" className="poster-card" onClick={() => setSelectedAd(ad)}>
                    <div className={`poster-visual theme-${idx % 3}`}>
                      {ad.image_url && (
                        <>
                          <img src={ad.image_url} alt={ad.title} />
                          <div className="poster-visual-scrim" />
                        </>
                      )}
                      <div className="poster-visual-top">
                        <span className="poster-badge">{ad.badge_label || ad.category}</span>
                        {ad.price_label && <span className="poster-price">{ad.price_label}</span>}
                      </div>
                      <div className="poster-visual-bot">
                        <h2 className="poster-title-overlay">{ad.title}</h2>
                        {ad.subtitle && <p className="poster-sub-overlay">{ad.subtitle}</p>}
                      </div>
                    </div>
                    <div className="poster-body">
                      {isJb && (
                        <div style={{ padding: '8px 10px', borderRadius: 12, background: '#FAF5EB', border: '1px solid #E3DAC8' }}>
                          <div className="row" style={{ fontSize: 11.5, fontWeight: 800, color: '#1C432A' }}>
                            <span>🍱 Progres Jumat Berkah</span>
                            <span>{ad.jb_terkumpul_porsi} / {ad.jb_target_porsi} porsi ({pct}%)</span>
                          </div>
                          <div className="jb-progress-track">
                            <div className="jb-progress-fill" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      )}
                      <p className="poster-desc">{ad.description}</p>
                      <div className="poster-foot">
                        <span>{ad.contact_name || 'Pengurus BKM'}</span>
                        <span style={{ color: '#8A6E2F' }}>💬 {cCount} • Detail →</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* SECTION 2: JADWAL SHOLAT ONLINE KEMENAG RI + PETUGAS JUMAT + KAJIAN RUTIN */}
        <section id="sholat">
          <div className="prayer-card">
            <div className="row">
              <div>
                <p style={{ margin: 0, fontSize: 10.5, fontWeight: 800, letterSpacing: 1.4, color: '#E8D29B', textTransform: 'uppercase' }}>
                  Jadwal Sholat Online Kemenag RI • {prayer?.city_name || settings?.prayer_city || 'Kab. Subang'}
                </p>
                <h2 style={{ fontFamily: 'Manrope, sans-serif', fontWeight: 800, fontSize: 20, margin: '4px 0 0', color: '#FAF5EB' }}>
                  Menuju Sholat {nextPrayer.name}
                </h2>
              </div>
              <div className="actions">
                <span style={{ padding: '6px 14px', borderRadius: 999, background: 'rgba(232,210,155,0.18)', border: '1px solid rgba(232,210,155,0.45)', color: '#F3E5BE', fontSize: 12, fontWeight: 800 }}>
                  ⏳ {nextPrayer.countdown || 'Waktu Sholat WIB'}
                </span>
              </div>
            </div>

            <div className="prayer-grid">
              {[
                { key: 'subuh', name: 'Subuh', t: prayer?.subuh || '04:22' },
                { key: 'dzuhur', name: 'Dzuhur', t: prayer?.dzuhur || '11:55' },
                { key: 'ashar', name: 'Ashar', t: prayer?.ashar || '15:18' },
                { key: 'maghrib', name: 'Maghrib', t: prayer?.maghrib || '18:04' },
                { key: 'isya', name: 'Isya', t: prayer?.isya || '19:19' },
              ].map((p) => (
                <div key={p.key} className={`prayer-slot ${nextPrayer.key === p.key ? 'next' : ''}`}>
                  <div className="prayer-slot-name">{p.name}</div>
                  <div className="prayer-slot-time">{p.t}</div>
                </div>
              ))}
            </div>

            {nextFriday && (
              <div className="prayer-jumat">
                <span>🗓 <strong>Petugas Jumat ({formatTanggal(nextFriday.friday_date)}):</strong></span>
                <span>🕌 Khatib: <strong>{nextFriday.khatib}</strong></span>
                {nextFriday.imam && <span>🎙 Imam: <strong>{nextFriday.imam}</strong></span>}
                {nextFriday.muadzin && <span>📣 Muadzin: <strong>{nextFriday.muadzin}</strong></span>}
                {nextFriday.bilal && <span>📖 Bilal: <strong>{nextFriday.bilal}</strong></span>}
              </div>
            )}
          </div>

          {(data?.kajianRutin ?? []).length > 0 && (
            <div style={{ marginTop: 14 }}>
              <div className="row" style={{ marginBottom: 4 }}>
                <span className="pub-sec-eyebrow" style={{ margin: 0 }}>● Jadwal Ngaji &amp; Kajian Rutinan</span>
                <span className="muted" style={{ fontSize: 11.5 }}>Otomatis disiarkan ke IG Story {settings?.ig_handle || ''}</span>
              </div>
              <div className="kajian-grid">
                {(data?.kajianRutin ?? []).map((k) => (
                  <div key={k.id} className="kajian-card">
                    <div className="row">
                      <span className="pill approved">{k.day_of_week} • {k.time_label}</span>
                      <span className="pill gold">{k.audience}</span>
                    </div>
                    <strong style={{ fontSize: 14.5, color: '#122E1D', marginTop: 4 }}>{k.title}</strong>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: '#1C432A' }}>👤 {k.ustadz}</div>
                    <div className="muted" style={{ fontSize: 11.5 }}>📍 {k.location}</div>
                    {k.description && <p className="muted" style={{ fontSize: 12, margin: '4px 0 0', lineHeight: 1.45 }}>{k.description}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* SECTION 3: IKLAN UMKM WARGA SGC */}
        <section id="umkm">
          <div className="pub-sec-head">
            <div>
              <p className="pub-sec-eyebrow">● Bantu Ekonomi Jamaah &amp; Tetangga</p>
              <h2 className="pub-sec-title">Iklan UMKM Warga SGC</h2>
            </div>
            {Number(settings?.allow_umkm_submit ?? 1) === 1 && (
              <button type="button" className="btn gold sm" onClick={() => setShowUmkmModal(true)}>
                + Pasang Iklan UMKM
              </button>
            )}
          </div>

          <div className="chip-row">
            {umkmCategories.map((cat) => (
              <button key={cat} type="button" className={`chip ${umkmCat === cat ? 'active' : ''}`} onClick={() => setUmkmCat(cat)}>
                {cat === 'SEMUA' ? `Semua (${data?.umkmAds?.length ?? 0})` : cat}
              </button>
            ))}
          </div>

          {filteredUmkm.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 28 }}>
              <p className="muted">Belum ada iklan UMKM pada kategori ini.</p>
            </div>
          ) : (
            <div className="poster-strip-3">
              {filteredUmkm.map((ad, idx) => {
                const cCount = (commentsByAd.get(ad.id) ?? []).length;
                const hasImg = Boolean(ad.image_url);
                return (
                  <button key={ad.id} type="button" className="poster-card" onClick={() => setSelectedAd(ad)}>
                    <div className={`poster-visual umkm-${idx % 3}`} style={hasImg ? { color: '#FAF5EB' } : undefined}>
                      {hasImg && (
                        <>
                          <img src={ad.image_url} alt={ad.title} />
                          <div className="poster-visual-scrim" />
                        </>
                      )}
                      <div className="poster-visual-top">
                        <span className="poster-badge">{ad.category}</span>
                        {ad.price_label && <span className="poster-price">{ad.price_label}</span>}
                      </div>
                      <div className="poster-visual-bot">
                        <h3 className="poster-title-overlay">{ad.title}</h3>
                        {ad.subtitle && <p className="poster-sub-overlay">{ad.subtitle}</p>}
                      </div>
                    </div>
                    <div className="poster-body">
                      <p className="poster-desc">{ad.description}</p>
                      <div className="poster-foot">
                        <span>👤 {ad.contact_name || 'Warga SGC'}</span>
                        <span style={{ color: '#8A6E2F' }}>💬 {cCount} • Tanya / WA →</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* SECTION 4: IRMA (REMAJA MASJID) + PENGURUS GAYA B AWAN */}
        <section id="irma">
          <div className="irma-banner">
            <div className="row" style={{ alignItems: 'flex-start' }}>
              <div>
                <p style={{ margin: 0, fontSize: 10.5, fontWeight: 800, letterSpacing: 1.5, color: '#E8D29B', textTransform: 'uppercase' }}>
                  ● Pemuda &amp; Generasi Masjid
                </p>
                <h2 style={{ fontFamily: 'Manrope, sans-serif', fontWeight: 800, fontSize: 23, margin: '4px 0 4px', color: '#FAF5EB' }}>
                  {settings?.irma_name || 'IRMA ASMAUL HUSNA'}
                </h2>
                <p style={{ margin: 0, fontSize: 13, color: '#DED5C2' }}>
                  {settings?.irma_tagline || 'Ikatan Remaja Masjid Asmaul Husna — Bergerak dalam Syiar, Media, & Aksi Sosial Pemuda.'}
                </p>
              </div>
              <div className="actions">
                {settings?.irma_instagram_url && isSafeHttpUrl(settings.irma_instagram_url) && (
                  <a href={settings.irma_instagram_url} target="_blank" rel="noopener noreferrer" className="btn gold sm">
                    📸 Instagram IRMA
                  </a>
                )}
                {settings?.irma_whatsapp_url && isSafeHttpUrl(settings.irma_whatsapp_url) && (
                  <a href={settings.irma_whatsapp_url} target="_blank" rel="noopener noreferrer" className="btn secondary sm" style={{ background: '#EBF4EE', color: '#0E2618' }}>
                    💬 Gabung Grup WA IRMA
                  </a>
                )}
              </div>
            </div>

            {(data?.irmaPrograms ?? []).length > 0 && (
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.2, textTransform: 'uppercase', color: '#E8D29B', marginBottom: 10 }}>
                  Program &amp; Kegiatan IRMA
                </div>
                <div className="irma-prog-grid">
                  {(data?.irmaPrograms ?? []).map((p) => (
                    <div key={p.id} className="irma-prog-card">
                      <div className="row" style={{ marginBottom: 4 }}>
                        <strong style={{ fontSize: 14, color: '#FAF5EB' }}>{p.title}</strong>
                        <span style={{ fontSize: 10.5, fontWeight: 800, color: '#E8D29B' }}>{p.schedule_label || p.category}</span>
                      </div>
                      <p style={{ margin: 0, fontSize: 12.5, color: '#DCD4C2', lineHeight: 1.5 }}>{p.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(data?.irmaMembers ?? []).length > 0 && (
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.2, textTransform: 'uppercase', color: '#E8D29B', marginBottom: 14 }}>
                  Pengurus IRMA Asmaul Husna
                </div>
                <div className="cloud-grid">
                  {(data?.irmaMembers ?? []).map((m) => (
                    <CloudPortrait
                      key={m.id}
                      name={m.full_name}
                      position={m.position}
                      bidang={m.bidang}
                      instagram={m.instagram}
                      photoUrl={m.photo_url}
                      variant="irma"
                      darkSurface
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* SECTION 5: PENGURUS BKM (GAYA B — BELAKANG AWAN TANPA KOTAK) */}
        {(data?.bkmMembers ?? []).length > 0 && (
          <section id="pengurus">
            <div className="pub-sec-head">
              <div>
                <p className="pub-sec-eyebrow">● Amanah Pengabdian Masjid</p>
                <h2 className="pub-sec-title">Susunan Pengurus BKM</h2>
              </div>
              <span className="pill approved">{data!.bkmMembers.length} Pengurus Aktif</span>
            </div>

            <div className="cloud-grid" style={{ paddingTop: 6 }}>
              {(data?.bkmMembers ?? []).map((m) => (
                <CloudPortrait
                  key={m.id}
                  name={m.full_name}
                  position={m.position}
                  bidang={m.bidang}
                  photoUrl={m.photo_url}
                  variant="bkm"
                />
              ))}
            </div>
          </section>
        )}

        {/* SECTION 6 (TERPISAH DI BAWAH — KHUSUS WEBSITE): TRANSPARANSI KAS MASJID */}
        {data?.kas && (
          <>
            <div className="kas-divider">
              <span>Section Terpisah • Khusus Pengunjung Website</span>
            </div>

            <section id="kas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="pub-sec-head" style={{ marginBottom: 0 }}>
                <div>
                  <p className="pub-sec-eyebrow">● Laporan Ringkas Terverifikasi BKM (Tidak Diposting ke Instagram)</p>
                  <h2 className="pub-sec-title">Transparansi Kas &amp; Infaq Masjid</h2>
                </div>
                <span className="pill approved">✓ Hanya transaksi disetujui Ketua BKM</span>
              </div>

              <div className="grid-3" style={{ margin: 0 }}>
                <div className="card card-hero">
                  <span className="muted">Saldo Kas Terverifikasi</span>
                  <div className="metric" style={{ color: '#E8D29B' }}>{formatRupiah(data.kas.saldo)}</div>
                  <span className="pill gold">{data.kas.accounts.length} Akun Kas Aktif</span>
                </div>
                <div className="card">
                  <span className="muted">Total Pemasukan Disetujui</span>
                  <div className="metric" style={{ color: '#1C432A' }}>{formatRupiah(data.kas.total_income)}</div>
                  <span className="pill approved">Terverifikasi</span>
                </div>
                <div className="card">
                  <span className="muted">Total Pengeluaran Disetujui</span>
                  <div className="metric" style={{ color: '#B42318' }}>{formatRupiah(data.kas.total_expense)}</div>
                  <span className="pill blue">Operasional &amp; Program</span>
                </div>
              </div>

              <div className="grid-2" style={{ margin: 0 }}>
                <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <h3 className="h3">Arus Kas 6 Bulan Terakhir</h3>
                    <p className="muted" style={{ fontSize: 12 }}>Hijau = Pemasukan • Emas = Pengeluaran (tanpa data pribadi donatur)</p>
                  </div>

                  {data.kas.monthly.length === 0 ? (
                    <p className="muted" style={{ padding: '20px 0', textAlign: 'center' }}>Belum ada transaksi disetujui pada grafik.</p>
                  ) : (
                    <div className="chart-bars">
                      {data.kas.monthly.map((m) => (
                        <div key={m.ym} className="chart-col" title={`${m.ym} | Masuk: ${formatRupiah(m.inVal)} | Keluar: ${formatRupiah(m.outVal)}`}>
                          <div className="chart-pair">
                            <div className="bar in" style={{ height: `${Math.max(4, Math.round((m.inVal / maxBar) * 120))}px` }} />
                            <div className="bar out" style={{ height: `${Math.max(4, Math.round((m.outVal / maxBar) * 120))}px` }} />
                          </div>
                          <span className="chart-lbl">{m.ym.slice(5)}/{m.ym.slice(2, 4)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {data.kas.accounts.length > 0 && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, paddingTop: 8, borderTop: '1px solid #EFE8DA' }}>
                      {data.kas.accounts.map((acc) => (
                        <div key={acc.id} style={{ padding: '10px 12px', borderRadius: 14, background: '#FAF5EB', border: '1px solid #E3DAC8' }}>
                          <div style={{ fontSize: 11, fontWeight: 700, color: '#6B5C3A' }}>{acc.name}</div>
                          <div style={{ fontFamily: 'Manrope, sans-serif', fontWeight: 800, fontSize: 14.5, color: '#1C432A', marginTop: 2 }}>
                            {formatRupiah(acc.balance)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
                  <div>
                    <span className="pill gold" style={{ marginBottom: 8 }}>Rekening &amp; QRIS Infaq Resmi</span>
                    <h3 className="h2" style={{ color: '#1C432A' }}>{portalTitle}</h3>
                    <p className="muted" style={{ fontSize: 12.5 }}>
                      Salurkan infaq operasional, pembangunan, Jumat Berkah, &amp; santunan sosial melalui rekening resmi BKM.
                    </p>
                  </div>

                  <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: 190, padding: 14, borderRadius: 16, background: '#FAF5EB', border: '1px solid #E3DAC8', fontSize: 12.5, lineHeight: 1.6 }}>
                      <div>Bank: <strong>{settings?.infaq_bank || '—'}</strong></div>
                      <div>
                        No. Rek:{' '}
                        <strong style={{ fontFamily: 'monospace', fontSize: 14, color: '#1C432A' }}>
                          {settings?.infaq_rekening || '—'}
                        </strong>
                      </div>
                      <div>a.n. <strong>{settings?.infaq_atas_nama || 'BKM Masjid Asmaul Husna'}</strong></div>
                    </div>
                    {settings?.qris_url ? (
                      <img
                        src={settings.qris_url}
                        alt="QRIS Masjid Asmaul Husna"
                        style={{ width: 132, height: 132, objectFit: 'contain', borderRadius: 14, border: '1px solid #E3DAC8', padding: 6, background: '#fff' }}
                      />
                    ) : null}
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        <footer style={{ textAlign: 'center', paddingTop: 14, borderTop: '1px solid #E3DAC8', fontSize: 12, color: '#6B5C3A' }}>
          <strong>{portalTitle}</strong>
          {data?.profile?.address ? ` • ${data.profile.address}` : ''}
          <div style={{ marginTop: 4, fontSize: 11 }}>
            Portal Resmi Warga &amp; SIM Internal BKM — Jadwal Sholat Online Kemenag RI • Data Internal Terkunci Penuh.
          </div>
        </footer>
      </main>

      <nav className="pub-mobile-nav" aria-label="Navigasi Mobile">
        <a href="#program">Program</a>
        <a href="#sholat">Sholat</a>
        <a href="#umkm">UMKM</a>
        <a href="#irma">IRMA</a>
        {data?.kas ? <a href="#kas">Kas</a> : <a href="#pengurus">BKM</a>}
      </nav>

      {/* Modal Detail Poster & Komentar */}
      {selectedAd && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedAd(null);
          }}
        >
          <div className="modal-card" style={{ maxWidth: 580 }}>
            <div className="modal-head">
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, color: '#E8D29B', textTransform: 'uppercase' }}>
                  {selectedAd.ad_group === 'program' ? 'Program Masjid' : 'Iklan UMKM Warga SGC'} • {selectedAd.category}
                </div>
                <h3 className="h3" style={{ color: '#fff', marginTop: 2 }}>{selectedAd.title}</h3>
              </div>
              <button type="button" className="drawer-close" onClick={() => setSelectedAd(null)}>✕</button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {selectedAd.image_url && (
                <img
                  src={selectedAd.image_url}
                  alt={selectedAd.title}
                  style={{ width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', borderRadius: 14, border: '1px solid #E3DAC8' }}
                />
              )}
              <div className="row">
                {selectedAd.subtitle && <span className="muted" style={{ fontWeight: 600 }}>{selectedAd.subtitle}</span>}
                {selectedAd.price_label && <span className="pill gold">{selectedAd.price_label}</span>}
              </div>
              <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.6, color: '#27382E', whiteSpace: 'pre-line' }}>
                {selectedAd.description}
              </p>

              <div className="actions">
                {selectedAd.contact_wa && (
                  <a
                    href={`https://wa.me/${selectedAd.contact_wa}?text=${encodeURIComponent("Assalamu'alaikum, saya melihat info \"" + selectedAd.title + "\" di website " + portalTitle + ".")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn"
                  >
                    💬 Hubungi via WhatsApp ({selectedAd.contact_name || 'Kontak'})
                  </a>
                )}
                {selectedAd.cta_url && isSafeHttpUrl(selectedAd.cta_url) && (
                  <a href={selectedAd.cta_url} target="_blank" rel="noopener noreferrer" className="btn gold">
                    Buka Tautan Info ↗
                  </a>
                )}
              </div>

              <div style={{ borderTop: '1px solid #EAE2D2', paddingTop: 14 }}>
                <h4 className="h3" style={{ marginBottom: 10 }}>
                  Komentar &amp; Tanya Jawab Warga ({(commentsByAd.get(selectedAd.id) ?? []).length})
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 200, overflowY: 'auto', marginBottom: 12 }}>
                  {(commentsByAd.get(selectedAd.id) ?? []).length === 0 ? (
                    <p className="muted" style={{ fontSize: 12 }}>Belum ada komentar. Silakan tulis pertanyaan di bawah.</p>
                  ) : (
                    (commentsByAd.get(selectedAd.id) ?? []).map((c) => (
                      <div
                        key={c.id}
                        style={{
                          padding: '9px 12px',
                          borderRadius: 12,
                          background: c.is_official ? '#EBF4EE' : '#FAF5EB',
                          border: `1px solid ${c.is_official ? '#B5D6C0' : '#E5DCCB'}`,
                        }}
                      >
                        <div className="row" style={{ marginBottom: 3 }}>
                          <strong style={{ fontSize: 12, color: '#1C432A' }}>
                            {c.author_name}{' '}
                            {c.is_official === 1 && <span className="pill approved" style={{ fontSize: 9.5, padding: '1px 6px' }}>Resmi BKM</span>}
                          </strong>
                          <span className="muted" style={{ fontSize: 10 }}>{formatDateTimeWib(c.created_at)}</span>
                        </div>
                        <p style={{ margin: 0, fontSize: 12.5, color: '#27382E' }}>{c.message}</p>
                      </div>
                    ))
                  )}
                </div>

                {Number(settings?.allow_comments ?? 1) === 1 ? (
                  <form onSubmit={handlePostComment} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <input
                      className="input"
                      required
                      placeholder="Nama Anda (mis: Ibu Rina / Pak Budi)"
                      value={commentAuthor}
                      onChange={(e) => setCommentAuthor(e.target.value)}
                    />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        className="input"
                        required
                        placeholder="Tulis pertanyaan atau komentar..."
                        value={commentMsg}
                        onChange={(e) => setCommentMsg(e.target.value)}
                        style={{ flex: 1 }}
                      />
                      <button type="submit" className="btn" disabled={postingComment}>
                        {postingComment ? '…' : 'Kirim'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="muted" style={{ fontSize: 12 }}>Kolom komentar sedang dinonaktifkan sementara oleh pengurus.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Pasang Iklan UMKM */}
      {showUmkmModal && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowUmkmModal(false);
          }}
        >
          <form className="modal-card" style={{ maxWidth: 620 }} onSubmit={handleUmkmSubmit}>
            <div className="modal-head">
              <h3 className="h3" style={{ color: '#fff' }}>Ajukan Iklan UMKM Warga SGC</h3>
              <button type="button" className="drawer-close" onClick={() => setShowUmkmModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <p className="muted" style={{ marginBottom: 12 }}>
                Iklan akan masuk moderasi pengurus BKM. Setelah disetujui, iklan tampil di papan UMKM dan berkesempatan dipromosikan di IG Story masjid.
              </p>
              <div className="form-grid">
                <div className="field">
                  <label>Judul Usaha / Iklan *</label>
                  <input required placeholder="Contoh: Katering Nasi Box Berkah" value={umkmForm.title} onChange={(e) => setUmkmForm({ ...umkmForm, title: e.target.value })} />
                </div>
                <div className="field">
                  <label>Kategori *</label>
                  <RoundedSelect
                    value={umkmForm.category}
                    onChange={(v) => setUmkmForm({ ...umkmForm, category: v })}
                    options={[
                      { value: 'Kuliner', label: 'Kuliner' },
                      { value: 'Jasa & Teknik', label: 'Jasa & Teknik' },
                      { value: 'Produk Muslim', label: 'Produk Muslim' },
                      { value: 'Pendidikan', label: 'Pendidikan / Les' },
                      { value: 'Lainnya', label: 'Lainnya' },
                    ]}
                    searchable={false}
                    ariaLabel="Kategori UMKM"
                  />
                </div>
                <div className="field">
                  <label>Harga / Promo Singkat</label>
                  <input placeholder="Mis: Mulai Rp 15.000" value={umkmForm.price_label} onChange={(e) => setUmkmForm({ ...umkmForm, price_label: e.target.value })} />
                </div>
                <div className="field">
                  <label>Nama Pemilik *</label>
                  <input required placeholder="Nama warga / toko" value={umkmForm.contact_name} onChange={(e) => setUmkmForm({ ...umkmForm, contact_name: e.target.value })} />
                </div>
                <div className="field">
                  <label>Nomor WhatsApp Aktif *</label>
                  <input required placeholder="0812xxxxxxxx" value={umkmForm.contact_wa} onChange={(e) => setUmkmForm({ ...umkmForm, contact_wa: e.target.value })} />
                </div>
                <div className="field">
                  <label>Lokasi Singkat / Blok</label>
                  <input placeholder="Mis: Blok C / Warga SGC" value={umkmForm.subtitle} onChange={(e) => setUmkmForm({ ...umkmForm, subtitle: e.target.value })} />
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label>Foto Produk / Usaha (Opsional — otomatis disesuaikan 16:9)</label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const dataUrl = await compressPosterImage(f);
                        setUmkmForm((prev) => ({ ...prev, image_url: dataUrl }));
                        notify('Foto iklan siap dikirim.', 'info');
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Gagal memproses foto.', 'error');
                      }
                    }}
                  />
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label>Deskripsi Lengkap *</label>
                  <textarea rows={3} required placeholder="Jelaskan produk/jasa, jam buka, dan cara pemesanan..." value={umkmForm.description} onChange={(e) => setUmkmForm({ ...umkmForm, description: e.target.value })} />
                </div>
              </div>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn neutral" onClick={() => setShowUmkmModal(false)}>Batal</button>
              <button type="submit" className="btn" disabled={submittingUmkm}>
                {submittingUmkm ? 'Mengirim…' : 'Kirim Pengajuan UMKM'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
