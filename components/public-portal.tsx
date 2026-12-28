'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useMemo, useState } from 'react';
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

type PublicSettings = {
  portal_title: string;
  portal_subtitle: string;
  show_kas_public: number;
  allow_umkm_submit: number;
  allow_service_submit: number;
  allow_comments: number;
  prayer_city: string;
  subuh: string;
  dzuhur: string;
  ashar: string;
  maghrib: string;
  isya: string;
  khatib_jumat: string;
  imam_jumat: string;
  infaq_bank: string;
  infaq_rekening: string;
  infaq_atas_nama: string;
  qris_url: string;
};

type PublicPayload = {
  profile: Record<string, string> | null;
  settings: PublicSettings;
  needsSetup: boolean;
  programAds: PublicAd[];
  umkmAds: PublicAd[];
  comments: PublicComment[];
  activities: { id: number; title: string; activity_date: string; location: string; status: string }[];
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

function computeNextPrayer(s?: PublicSettings): { key: string; name: string; countdown: string } {
  if (!s) return { key: 'maghrib', name: 'Maghrib', countdown: '' };
  const list = [
    { key: 'subuh', name: 'Subuh', t: s.subuh || '04:22' },
    { key: 'dzuhur', name: 'Dzuhur', t: s.dzuhur || '11:55' },
    { key: 'ashar', name: 'Ashar', t: s.ashar || '15:18' },
    { key: 'maghrib', name: 'Maghrib', t: s.maghrib || '18:04' },
    { key: 'isya', name: 'Isya', t: s.isya || '19:19' },
  ];
  // Ambil jam & menit WIB
  let nowMins = 0;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date());
    const hh = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
    const mm = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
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

export default function PublicPortal({ loggedUser }: { loggedUser: SessionUser | null }) {
  const { notify } = useToast();
  const [data, setData] = useState<PublicPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [umkmCat, setUmkmCat] = useState('SEMUA');
  const [selectedAd, setSelectedAd] = useState<PublicAd | null>(null);

  // Komentar warga
  const [commentAuthor, setCommentAuthor] = useState('');
  const [commentMsg, setCommentMsg] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  // Tab layanan publik terbatas
  const [serviceTab, setServiceTab] = useState<'umkm' | 'layanan' | 'aspirasi' | 'lacak'>('umkm');

  // Form ajukan UMKM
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

  // Form Layanan & Aspirasi
  const [reqForm, setReqForm] = useState({
    category: 'Pinjam Aula / Fasilitas',
    requester_name: '',
    requester_phone: '',
    subject: '',
    message: '',
  });
  const [submittingReq, setSubmittingReq] = useState(false);
  const [lastTicket, setLastTicket] = useState<string>('');

  // Lacak Tiket
  const [ticketCode, setTicketCode] = useState('');
  const [ticketResult, setTicketResult] = useState<Record<string, unknown> | null>(null);
  const [ticketErr, setTicketErr] = useState('');
  const [checkingTicket, setCheckingTicket] = useState(false);

  async function loadPublic() {
    setLoadError('');
    try {
      const r = await fetch('/api/public', { cache: 'no-store' });
      const d = await r.json();
      if (r.ok) {
        setData(d as PublicPayload);
      } else {
        setLoadError(String(d.error || 'Gagal memuat data dari server/Turso.'));
      }
    } catch {
      setLoadError('Tidak dapat terhubung ke server API.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadPublic();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const settings = data?.settings;
  const nextPrayer = useMemo(() => computeNextPrayer(settings), [settings]);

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
      notify(d.message || 'Pengajuan iklan masuk moderasi BKM.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengajukan iklan.', 'error');
    } finally {
      setSubmittingUmkm(false);
    }
  }

  async function handleRequestSubmit(e: FormEvent, reqType: 'layanan' | 'aspirasi') {
    e.preventDefault();
    setSubmittingReq(true);
    setLastTicket('');
    try {
      const r = await fetch('/api/public/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...reqForm, request_type: reqType }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Gagal mengirim permintaan.');
      setLastTicket(String(d.ticket_code || ''));
      setTicketCode(String(d.ticket_code || ''));
      setReqForm({
        category: reqType === 'layanan' ? 'Pinjam Aula / Fasilitas' : 'Saran Kegiatan',
        requester_name: '',
        requester_phone: '',
        subject: '',
        message: '',
      });
      notify(`Terkirim! Simpan kode tiket Anda: ${d.ticket_code}`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengirim.', 'error');
    } finally {
      setSubmittingReq(false);
    }
  }

  async function handleCheckTicket(e: FormEvent) {
    e.preventDefault();
    if (!ticketCode.trim()) return;
    setCheckingTicket(true);
    setTicketErr('');
    setTicketResult(null);
    try {
      const r = await fetch(`/api/public/ticket?code=${encodeURIComponent(ticketCode.trim())}`, { cache: 'no-store' });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Kode tiket tidak ditemukan.');
      setTicketResult(d.ticket as Record<string, unknown>);
    } catch (err) {
      setTicketErr(err instanceof Error ? err.message : 'Gagal melacak tiket.');
    } finally {
      setCheckingTicket(false);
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
      {/* Sticky Top Navbar */}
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
            <a href="#sholat">Jadwal Sholat</a>
            <a href="#umkm">UMKM Warga</a>
            {data?.kas && <a href="#kas">Kas Masjid</a>}
            <a href="#layanan">Layanan</a>
          </nav>

          <div className="actions">
            {data?.needsSetup && (
              <Link href="/setup" className="btn gold sm">
                ⚙ Aktivasi Admin
              </Link>
            )}
            <Link href={internalHref} className="btn sm">
              {loggedUser ? `Dashboard (${loggedUser.name.split(' ')[0]})` : '🔒 Internal BKM'}
            </Link>
          </div>
        </div>
      </header>

      <main className="pub-container">
        {loadError && (
          <div className="alert error">
            <strong>Koneksi Database / Pengaturan Belum Lengkap:</strong> {loadError}
            <div style={{ fontSize: 12, marginTop: 4 }}>
              Pastikan <code>TURSO_DATABASE_URL</code>, <code>TURSO_AUTH_TOKEN</code>, dan <code>AUTH_SECRET</code> sudah diisi di Vercel → Settings → Environment Variables, lalu klik <strong>Redeploy</strong>.
            </div>
          </div>
        )}
        {/* ==================== SECTION 1 (PALING ATAS): IKLAN PROGRAM MASJID (POSTER DIBAGI 3) ==================== */}
        <section id="program">
          <div className="pub-sec-head">
            <div>
              <p className="pub-sec-eyebrow">● Program &amp; Syiar Resmi</p>
              <h1 className="pub-sec-title">Iklan Program Masjid</h1>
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
                return (
                  <button
                    key={ad.id}
                    type="button"
                    className="poster-card"
                    onClick={() => setSelectedAd(ad)}
                  >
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

        {/* ==================== SECTION 2 (DI BAWAHNYA): JADWAL SHOLAT ==================== */}
        <section id="sholat">
          <div className="prayer-card">
            <div className="row">
              <div>
                <p style={{ margin: 0, fontSize: 10.5, fontWeight: 800, letterSpacing: 1.4, color: '#E8D29B', textTransform: 'uppercase' }}>
                  Jadwal Sholat Harian • {settings?.prayer_city || 'Subang, Jawa Barat'}
                </p>
                <h2 style={{ fontFamily: 'Manrope, sans-serif', fontWeight: 800, fontSize: 20, margin: '4px 0 0', color: '#FAF5EB' }}>
                  Menuju Sholat {nextPrayer.name}
                </h2>
              </div>
              <span style={{ padding: '6px 14px', borderRadius: 999, background: 'rgba(232,210,155,0.18)', border: '1px solid rgba(232,210,155,0.45)', color: '#F3E5BE', fontSize: 12, fontWeight: 800 }}>
                ⏳ {nextPrayer.countdown || 'Waktu Sholat WIB'}
              </span>
            </div>

            <div className="prayer-grid">
              {[
                { key: 'subuh', name: 'Subuh', t: settings?.subuh || '04:22' },
                { key: 'dzuhur', name: 'Dzuhur', t: settings?.dzuhur || '11:55' },
                { key: 'ashar', name: 'Ashar', t: settings?.ashar || '15:18' },
                { key: 'maghrib', name: 'Maghrib', t: settings?.maghrib || '18:04' },
                { key: 'isya', name: 'Isya', t: settings?.isya || '19:19' },
              ].map((p) => (
                <div key={p.key} className={`prayer-slot ${nextPrayer.key === p.key ? 'next' : ''}`}>
                  <div className="prayer-slot-name">{p.name}</div>
                  <div className="prayer-slot-time">{p.t}</div>
                </div>
              ))}
            </div>

            <div className="prayer-jumat">
              <span>🕌 <strong>Khatib Jumat:</strong> {settings?.khatib_jumat || '—'}</span>
              <span>🎙 <strong>Imam Jumat:</strong> {settings?.imam_jumat || '—'}</span>
              {(data?.activities ?? []).length > 0 && (
                <span>
                  📅 <strong>Agenda Terdekat:</strong> {data!.activities[0].title} ({formatTanggal(data!.activities[0].activity_date)})
                </span>
              )}
            </div>
          </div>
        </section>

        {/* ==================== SECTION 3 (DI BAWAHNYA LAGI): IKLAN UMKM WARGA (POSTER DIBAGI 3) ==================== */}
        <section id="umkm">
          <div className="pub-sec-head">
            <div>
              <p className="pub-sec-eyebrow">● Ekonomi &amp; Komunikasi Jamaah</p>
              <h2 className="pub-sec-title">Iklan UMKM &amp; Usaha Warga</h2>
            </div>
            {Number(settings?.allow_umkm_submit ?? 1) === 1 && (
              <a
                href="#layanan"
                className="btn gold sm"
                onClick={() => setServiceTab('umkm')}
              >
                + Pasang Iklan UMKM
              </a>
            )}
          </div>

          <div className="chip-row">
            {umkmCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip ${umkmCat === cat ? 'active' : ''}`}
                onClick={() => setUmkmCat(cat)}
              >
                {cat === 'SEMUA' ? `Semua (${data?.umkmAds?.length ?? 0})` : cat}
              </button>
            ))}
          </div>

          {filteredUmkm.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 28 }}>
              <p className="muted">Belum ada iklan UMKM pada kategori ini. Warga dapat mengajukan iklan melalui form di bawah.</p>
            </div>
          ) : (
            <div className="poster-strip-3">
              {filteredUmkm.map((ad, idx) => {
                const cCount = (commentsByAd.get(ad.id) ?? []).length;
                const hasImg = Boolean(ad.image_url);
                return (
                  <button
                    key={ad.id}
                    type="button"
                    className="poster-card"
                    onClick={() => setSelectedAd(ad)}
                  >
                    <div
                      className={`poster-visual umkm-${idx % 3}`}
                      style={hasImg ? { color: '#FAF5EB' } : undefined}
                    >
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
                        <span>👤 {ad.contact_name || 'Warga Jamaah'}</span>
                        <span style={{ color: '#8A6E2F' }}>💬 {cCount} • Tanya / WA →</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* ==================== SECTION 4 (TERPISAH DI BAWAHNYA): TRANSPARANSI KAS MASJID ==================== */}
        {data?.kas && (
          <>
            <div className="kas-divider">
              <span>Section Terpisah • Transparansi Kas Resmi</span>
            </div>

            <section id="kas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="pub-sec-head" style={{ marginBottom: 0 }}>
                <div>
                  <p className="pub-sec-eyebrow">● Laporan Ringkas Terverifikasi BKM</p>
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
                {/* Grafik 6 Bulan + Saldo per Akun */}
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

                {/* Kartu Salurkan Infaq / QRIS Resmi */}
                <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
                  <div>
                    <span className="pill gold" style={{ marginBottom: 8 }}>Infaq Kemakmuran Masjid</span>
                    <h3 className="h2" style={{ color: '#1C432A' }}>{portalTitle}</h3>
                    <p className="muted" style={{ fontSize: 12.5 }}>
                      Salurkan infaq &amp; wakaf terbaik melalui rekening resmi BKM. Seluruh dana dicatat dan diverifikasi Ketua BKM.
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
                        style={{ width: 128, height: 128, objectFit: 'contain', borderRadius: 14, border: '1px solid #E3DAC8', padding: 6, background: '#fff' }}
                      />
                    ) : null}
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {/* ==================== SECTION 5: LAYANAN & PERMINTAAN UMUM TERBATAS ==================== */}
        <section id="layanan">
          <div className="pub-sec-head">
            <div>
              <p className="pub-sec-eyebrow">● Akses Publik Terbatas &amp; Terkontrol</p>
              <h2 className="pub-sec-title">Pasang Iklan UMKM, Layanan &amp; Lacak Tiket</h2>
            </div>
          </div>

          <div className="card">
            <div className="chip-row" style={{ marginBottom: 16 }}>
              {[
                { id: 'umkm', label: '🏪 Ajukan Iklan UMKM' },
                { id: 'layanan', label: '📋 Layanan Masjid' },
                { id: 'aspirasi', label: '✉ Aspirasi Privat' },
                { id: 'lacak', label: '🔎 Cek Status Tiket' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`chip ${serviceTab === t.id ? 'active' : ''}`}
                  onClick={() => setServiceTab(t.id as typeof serviceTab)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {serviceTab === 'umkm' && (
              Number(settings?.allow_umkm_submit ?? 1) !== 1 ? (
                <div className="alert info">Pengajuan iklan UMKM sedang ditutup sementara oleh pengurus BKM.</div>
              ) : (
                <form onSubmit={handleUmkmSubmit}>
                  <p className="muted" style={{ marginBottom: 10 }}>
                    Iklan UMKM yang diajukan warga akan masuk antrean <strong>moderasi BKM</strong> sebelum tayang di papan UMKM.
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
                      <input placeholder="Mis: Blok C / RT 02" value={umkmForm.subtitle} onChange={(e) => setUmkmForm({ ...umkmForm, subtitle: e.target.value })} />
                    </div>
                    <div className="field" style={{ gridColumn: '1 / -1' }}>
                      <label>Foto Poster / Produk (Opsional — otomatis disesuaikan 16:9)</label>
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
                  <button type="submit" className="btn" disabled={submittingUmkm}>
                    {submittingUmkm ? 'Mengirim…' : 'Kirim Pengajuan Iklan UMKM'}
                  </button>
                </form>
              )
            )}

            {(serviceTab === 'layanan' || serviceTab === 'aspirasi') && (
              Number(settings?.allow_service_submit ?? 1) !== 1 ? (
                <div className="alert info">Pengajuan layanan &amp; aspirasi sedang ditutup sementara oleh pengurus BKM.</div>
              ) : (
                <form onSubmit={(e) => handleRequestSubmit(e, serviceTab)}>
                  <p className="muted" style={{ marginBottom: 10 }}>
                    {serviceTab === 'layanan'
                      ? 'Ajukan permohonan layanan masjid terbatas. Anda akan langsung mendapatkan Kode Tiket untuk melacak tanggapan pengurus.'
                      : 'Kirim saran, kritik, atau laporan privat langsung ke Panel Internal BKM (tidak dipublikasikan ke umum).'}
                  </p>
                  {lastTicket && (
                    <div className="alert success">
                      Berhasil dikirim! Simpan Kode Tiket Anda: <strong>{lastTicket}</strong> — lacak progresnya di tab <em>Cek Status Tiket</em>.
                    </div>
                  )}
                  <div className="form-grid">
                    <div className="field">
                      <label>Kategori *</label>
                      <RoundedSelect
                        value={reqForm.category}
                        onChange={(v) => setReqForm({ ...reqForm, category: v })}
                        options={
                          serviceTab === 'layanan'
                            ? [
                                { value: 'Pinjam Aula / Fasilitas', label: 'Pinjam Aula / Fasilitas' },
                                { value: 'Usulan Bantuan Sosial', label: 'Usulan Bantuan Sosial' },
                                { value: 'Permintaan Kajian / Doa', label: 'Permintaan Kajian / Doa' },
                                { value: 'Administrasi / Surat', label: 'Administrasi / Surat' },
                              ]
                            : [
                                { value: 'Saran Kegiatan', label: 'Saran Kegiatan' },
                                { value: 'Kebersihan & Fasilitas', label: 'Kebersihan & Fasilitas' },
                                { value: 'Keamanan & Parkir', label: 'Keamanan & Parkir' },
                                { value: 'Masukan Lainnya', label: 'Masukan Lainnya' },
                              ]
                        }
                        searchable={false}
                        ariaLabel="Kategori permintaan"
                      />
                    </div>
                    <div className="field">
                      <label>Nama Pengirim *</label>
                      <input required placeholder="Nama Anda (atau Hamba Allah)" value={reqForm.requester_name} onChange={(e) => setReqForm({ ...reqForm, requester_name: e.target.value })} />
                    </div>
                    <div className="field">
                      <label>No. WhatsApp (Privat — hanya terlihat pengurus)</label>
                      <input placeholder="0812xxxxxxxx" value={reqForm.requester_phone} onChange={(e) => setReqForm({ ...reqForm, requester_phone: e.target.value })} />
                    </div>
                    <div className="field">
                      <label>Perihal Singkat *</label>
                      <input required placeholder="Contoh: Izin pakai aula untuk akad nikah" value={reqForm.subject} onChange={(e) => setReqForm({ ...reqForm, subject: e.target.value })} />
                    </div>
                    <div className="field" style={{ gridColumn: '1 / -1' }}>
                      <label>Rincian Pesan *</label>
                      <textarea rows={3} required placeholder="Tuliskan detail tanggal, kebutuhan, atau masukan Anda..." value={reqForm.message} onChange={(e) => setReqForm({ ...reqForm, message: e.target.value })} />
                    </div>
                  </div>
                  <button type="submit" className="btn" disabled={submittingReq}>
                    {submittingReq ? 'Mengirim…' : serviceTab === 'layanan' ? 'Kirim Permohonan Layanan' : 'Kirim Aspirasi Privat'}
                  </button>
                </form>
              )
            )}

            {serviceTab === 'lacak' && (
              <div>
                <p className="muted" style={{ marginBottom: 10 }}>
                  Masukkan Kode Tiket Anda untuk mengecek status &amp; balasan resmi BKM (data warga lain tetap terlindungi).
                </p>
                <form onSubmit={handleCheckTicket} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', maxWidth: 460 }}>
                  <input
                    className="input"
                    required
                    placeholder="Contoh: REQ-2026-1234"
                    value={ticketCode}
                    onChange={(e) => setTicketCode(e.target.value.toUpperCase())}
                    style={{ flex: 1, minWidth: 200, fontFamily: 'monospace', fontWeight: 700 }}
                  />
                  <button type="submit" className="btn" disabled={checkingTicket}>
                    {checkingTicket ? 'Mencari…' : 'Cek Tiket'}
                  </button>
                </form>

                {ticketErr && <div className="alert error" style={{ maxWidth: 520 }}>{ticketErr}</div>}

                {ticketResult && (
                  <div style={{ marginTop: 14, padding: 16, borderRadius: 16, background: '#FAF5EB', border: '1px solid #C3AB74', maxWidth: 620 }}>
                    <div className="row" style={{ marginBottom: 8 }}>
                      <strong style={{ fontFamily: 'monospace', fontSize: 15, color: '#1C432A' }}>
                        {String(ticketResult.ticket_code)}
                      </strong>
                      <span className={`pill ${ticketResult.status === 'selesai' ? 'approved' : ticketResult.status === 'ditolak' ? 'rejected' : 'pending'}`}>
                        {String(ticketResult.status).toUpperCase()}
                      </span>
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 700 }}>{String(ticketResult.subject)}</div>
                    <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                      {String(ticketResult.category)} • Pemohon: {String(ticketResult.requester_name)} • {formatDateTimeWib(ticketResult.created_at)}
                    </div>
                    <div style={{ marginTop: 10, padding: 12, borderRadius: 12, background: '#fff', border: '1px solid #E3DAC8', fontSize: 13 }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: '#1C432A', marginBottom: 4 }}>Tanggapan Pengurus BKM:</div>
                      {ticketResult.admin_reply ? String(ticketResult.admin_reply) : <span className="muted">Permohonan Anda sedang menunggu peninjauan pengurus.</span>}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Footer */}
        <footer style={{ textAlign: 'center', paddingTop: 12, borderTop: '1px solid #E3DAC8', fontSize: 12, color: '#6B5C3A' }}>
          <strong>{portalTitle}</strong>
          {data?.profile?.address ? ` • ${data.profile.address}` : ''}
          <div style={{ marginTop: 4, fontSize: 11 }}>
            Portal Publik Warga &amp; SIM Internal BKM — Data pribadi jamaah &amp; dokumen internal terkunci penuh di Panel Internal.
          </div>
        </footer>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="pub-mobile-nav" aria-label="Navigasi Mobile">
        <a href="#program">Program</a>
        <a href="#sholat">Sholat</a>
        <a href="#umkm">UMKM</a>
        {data?.kas && <a href="#kas">Kas</a>}
        <a href="#layanan">Layanan</a>
      </nav>

      {/* Modal Detail Poster & Komentar Warga */}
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
                  {selectedAd.ad_group === 'program' ? 'Program Masjid' : 'Iklan UMKM Warga'} • {selectedAd.category}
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

              {/* Komentar & Tanya Jawab Warga */}
              <div style={{ borderTop: '1px solid #EAE2D2', paddingTop: 14 }}>
                <h4 className="h3" style={{ marginBottom: 10 }}>
                  Komentar &amp; Tanya Jawab Warga ({(commentsByAd.get(selectedAd.id) ?? []).length})
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 200, overflowY: 'auto', marginBottom: 12 }}>
                  {(commentsByAd.get(selectedAd.id) ?? []).length === 0 ? (
                    <p className="muted" style={{ fontSize: 12 }}>Belum ada komentar. Silakan tulis pertanyaan atau dukungan di bawah.</p>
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
    </div>
  );
}
