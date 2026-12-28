'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import RoundedSelect from '@/components/rounded-select';
import { useToast } from '@/components/toast-provider';
import { formatDateTimeWib } from '@/lib/format';

type AdRow = {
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
  status: 'pending' | 'approved' | 'rejected';
  sort_order: number;
  created_at: string;
};

type CommentRow = {
  id: number;
  ad_id: number;
  ad_title: string;
  ad_group: string;
  author_name: string;
  message: string;
  is_official: number;
  created_at: string;
};

type ReqRow = {
  id: number;
  ticket_code: string;
  request_type: 'layanan' | 'aspirasi';
  category: string;
  requester_name: string;
  requester_phone: string;
  subject: string;
  message: string;
  status: 'menunggu' | 'diproses' | 'selesai' | 'ditolak';
  admin_reply: string;
  handled_by_name: string;
  created_at: string;
};

type SettingsObj = {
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

function compressImage(file: File, w = 720, h = 405): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar valid.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas tidak didukung.'));
        const ratio = img.width / img.height;
        const target = w / h;
        let sx = 0, sy = 0, sw = img.width, sh = img.height;
        if (ratio > target) {
          sw = img.height * target;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / target;
          sy = (img.height - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const EMPTY_AD = {
  id: 0,
  ad_group: 'program' as 'program' | 'umkm',
  category: 'Kajian Rutin',
  title: '',
  subtitle: '',
  description: '',
  price_label: '',
  contact_name: '',
  contact_wa: '',
  image_url: '',
  badge_label: 'PROGRAM MASJID',
  cta_url: '',
  status: 'approved' as 'pending' | 'approved' | 'rejected',
  sort_order: 1,
};

export default function PublikModerationPage() {
  const { notify, askConfirm } = useToast();
  const [tab, setTab] = useState<'program' | 'umkm' | 'tiket' | 'komentar' | 'kontrol'>('program');
  const [ads, setAds] = useState<AdRow[]>([]);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [requests, setRequests] = useState<ReqRow[]>([]);
  const [settings, setSettings] = useState<SettingsObj | null>(null);
  const [canEditSettings, setCanEditSettings] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [showAdForm, setShowAdForm] = useState(false);
  const [adForm, setAdForm] = useState(EMPTY_AD);

  const [replyTarget, setReplyTarget] = useState<ReqRow | null>(null);
  const [replyStatus, setReplyStatus] = useState<'menunggu' | 'diproses' | 'selesai' | 'ditolak'>('diproses');
  const [replyText, setReplyText] = useState('');

  async function load() {
    setError('');
    try {
      const r = await fetch('/api/internal/publik', { cache: 'no-store' });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Gagal memuat data portal publik.');
      setAds((d.ads ?? []) as AdRow[]);
      setComments((d.comments ?? []) as CommentRow[]);
      setRequests((d.requests ?? []) as ReqRow[]);
      if (d.settings) setSettings(d.settings as SettingsObj);
      setCanEditSettings(Boolean(d.canEditSettings));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat.');
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const programAds = ads.filter((a) => a.ad_group === 'program');
  const umkmAds = ads.filter((a) => a.ad_group === 'umkm');
  const pendingUmkmCount = umkmAds.filter((a) => a.status === 'pending').length;
  const pendingReqCount = requests.filter((r) => r.status === 'menunggu').length;

  function openNewAd(group: 'program' | 'umkm') {
    setAdForm({
      ...EMPTY_AD,
      ad_group: group,
      category: group === 'program' ? 'Kajian Rutin' : 'Kuliner',
      badge_label: group === 'program' ? 'PROGRAM MASJID' : 'UMKM WARGA',
      sort_order: (group === 'program' ? programAds.length : umkmAds.length) + 1,
    });
    setShowAdForm(true);
  }

  function openEditAd(a: AdRow) {
    setAdForm({
      id: a.id,
      ad_group: a.ad_group,
      category: a.category,
      title: a.title,
      subtitle: a.subtitle || '',
      description: a.description,
      price_label: a.price_label || '',
      contact_name: a.contact_name || '',
      contact_wa: a.contact_wa || '',
      image_url: a.image_url || '',
      badge_label: a.badge_label || '',
      cta_url: a.cta_url || '',
      status: a.status,
      sort_order: a.sort_order || 1,
    });
    setShowAdForm(true);
  }

  async function saveAd(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const isEdit = adForm.id > 0;
      const r = await fetch('/api/internal/publik', {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isEdit ? { kind: 'ad_edit', id: adForm.id, data: adForm } : adForm),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Gagal menyimpan poster.');
      setShowAdForm(false);
      notify(isEdit ? 'Poster diperbarui.' : 'Poster baru ditambahkan.', 'success');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function setAdStatus(id: number, status: 'approved' | 'rejected') {
    const r = await fetch('/api/internal/publik', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'ad_status', id, status }),
    });
    const d = await r.json();
    if (!r.ok) return notify(d.error || 'Gagal memperbarui status.', 'error');
    notify(status === 'approved' ? 'Iklan disetujui & langsung tayang di Portal Warga!' : 'Iklan ditolak.', status === 'approved' ? 'success' : 'info');
    await load();
  }

  async function deleteItem(kind: 'ad' | 'comment' | 'request', id: number, label: string) {
    const ok = await askConfirm({
      title: `Hapus ${label}?`,
      message: 'Data ini akan dihapus permanen dan dicatat di Audit Aktivitas.',
      confirmText: 'Hapus',
      danger: true,
    });
    if (!ok) return;
    const r = await fetch(`/api/internal/publik?kind=${kind}&id=${id}`, { method: 'DELETE' });
    const d = await r.json();
    if (!r.ok) return notify(d.error || 'Gagal menghapus.', 'error');
    notify(`${label} dihapus.`, 'info');
    await load();
  }

  async function submitTicketReply(e: FormEvent) {
    e.preventDefault();
    if (!replyTarget) return;
    setBusy(true);
    const r = await fetch('/api/internal/publik', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'request_reply', id: replyTarget.id, data: { status: replyStatus, admin_reply: replyText } }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return notify(d.error || 'Gagal menyimpan tanggapan.', 'error');
    setReplyTarget(null);
    notify('Status & tanggapan tiket diperbarui.', 'success');
    await load();
  }

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setBusy(true);
    const r = await fetch('/api/internal/publik', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'settings', data: settings }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return notify(d.error || 'Gagal menyimpan pengaturan.', 'error');
    notify('Pengaturan Portal Publik, Jadwal Sholat & QRIS berhasil disimpan!', 'success');
    await load();
  }

  return (
    <main className="content">
      <div className="row" style={{ marginBottom: 14 }}>
        <div>
          <p className="eyebrow">MANAJEMEN WEBSITE WARGA</p>
          <h1 className="h1">Portal Publik &amp; Moderasi</h1>
          <p className="muted">Kelola 3 poster Program Masjid, moderasi Iklan UMKM warga, balas Tiket Layanan, dan atur sakelar Transparansi Kas.</p>
        </div>
        <div className="actions">
          <Link href="/" className="btn gold">🌐 Lihat Website Warga</Link>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="chip-row" style={{ marginBottom: 16 }}>
        {[
          { id: 'program', label: `📢 Program Masjid (${programAds.length})` },
          { id: 'umkm', label: `🏪 Moderasi UMKM (${umkmAds.length}${pendingUmkmCount ? ` • ${pendingUmkmCount} baru` : ''})` },
          { id: 'tiket', label: `📋 Tiket & Aspirasi (${requests.length}${pendingReqCount ? ` • ${pendingReqCount} baru` : ''})` },
          { id: 'komentar', label: `💬 Komentar Warga (${comments.length})` },
          { id: 'kontrol', label: '⚙ Kontrol Publik, Sholat & QRIS' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={`chip ${tab === t.id ? 'active' : ''}`}
            onClick={() => setTab(t.id as typeof tab)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1 & 2: PROGRAM MASJID / MODERASI UMKM */}
      {(tab === 'program' || tab === 'umkm') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="row">
            <h3 className="h3">
              {tab === 'program' ? 'Poster Iklan Program Masjid (Tampil Paling Atas — Dibagi 3)' : 'Iklan UMKM & Usaha Warga (Tampil di Bawah Jadwal Sholat — Dibagi 3)'}
            </h3>
            <button type="button" className="btn" onClick={() => openNewAd(tab)}>
              + Tambah {tab === 'program' ? 'Program Masjid' : 'Iklan UMKM'}
            </button>
          </div>

          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Urutan</th>
                  <th>Judul &amp; Kategori</th>
                  <th>Info Harga / Kontak</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {(tab === 'program' ? programAds : umkmAds).length === 0 ? (
                  <tr><td colSpan={5} className="muted" style={{ textAlign: 'center', padding: 24 }}>Belum ada data poster.</td></tr>
                ) : (
                  (tab === 'program' ? programAds : umkmAds).map((a) => (
                    <tr key={a.id}>
                      <td className="nowrap"><strong>#{a.sort_order}</strong></td>
                      <td>
                        <strong>{a.title}</strong>
                        <div className="muted" style={{ fontSize: 11.5 }}>{a.category} {a.subtitle ? `• ${a.subtitle}` : ''}</div>
                      </td>
                      <td style={{ fontSize: 12 }}>
                        <div>{a.price_label || '—'}</div>
                        <div className="muted" style={{ fontSize: 11 }}>{a.contact_name} {a.contact_wa ? `(${a.contact_wa})` : ''}</div>
                      </td>
                      <td><span className={`pill ${a.status}`}>{a.status === 'approved' ? 'Tayang' : a.status === 'pending' ? 'Menunggu' : 'Ditolak'}</span></td>
                      <td className="nowrap">
                        <div className="actions">
                          {a.status !== 'approved' && (
                            <button type="button" className="btn sm" onClick={() => setAdStatus(a.id, 'approved')}>Setujui</button>
                          )}
                          {a.status === 'pending' && (
                            <button type="button" className="btn danger sm" onClick={() => setAdStatus(a.id, 'rejected')}>Tolak</button>
                          )}
                          <button type="button" className="btn secondary sm" onClick={() => openEditAd(a)}>Edit</button>
                          <button type="button" className="btn danger sm" onClick={() => deleteItem('ad', a.id, a.title)}>Hapus</button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: TIKET LAYANAN & ASPIRASI */}
      {tab === 'tiket' && (
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Kode Tiket</th>
                <th>Jenis &amp; Kategori</th>
                <th>Pemohon</th>
                <th>Perihal &amp; Pesan</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {requests.length === 0 ? (
                <tr><td colSpan={6} className="muted" style={{ textAlign: 'center', padding: 24 }}>Belum ada tiket layanan atau aspirasi warga.</td></tr>
              ) : (
                requests.map((r) => (
                  <tr key={r.id}>
                    <td className="nowrap" style={{ fontFamily: 'monospace', fontWeight: 800, color: '#1C432A' }}>{r.ticket_code}</td>
                    <td className="nowrap">
                      <span className={`pill ${r.request_type === 'layanan' ? 'blue' : 'gold'}`}>{r.request_type.toUpperCase()}</span>
                      <div className="muted" style={{ fontSize: 11, marginTop: 3 }}>{r.category}</div>
                    </td>
                    <td>
                      <strong>{r.requester_name}</strong>
                      <div className="muted" style={{ fontSize: 11 }}>{r.requester_phone || 'Tanpa WA'}</div>
                    </td>
                    <td style={{ maxWidth: 320 }}>
                      <strong>{r.subject}</strong>
                      <div className="muted" style={{ fontSize: 11.5 }}>{r.message}</div>
                      {r.admin_reply && (
                        <div style={{ fontSize: 11, color: '#1C432A', marginTop: 4 }}>
                          <strong>Balasan BKM:</strong> {r.admin_reply}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className={`pill ${r.status === 'selesai' ? 'approved' : r.status === 'ditolak' ? 'rejected' : 'pending'}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="nowrap">
                      <div className="actions">
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => {
                            setReplyTarget(r);
                            setReplyStatus(r.status === 'menunggu' ? 'diproses' : r.status);
                            setReplyText(r.admin_reply || '');
                          }}
                        >
                          Tanggapi
                        </button>
                        <button type="button" className="btn danger sm" onClick={() => deleteItem('request', r.id, r.ticket_code)}>Hapus</button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 4: KOMENTAR WARGA */}
      {tab === 'komentar' && (
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Poster / Iklan</th>
                <th>Pengirim</th>
                <th>Komentar</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {comments.length === 0 ? (
                <tr><td colSpan={5} className="muted" style={{ textAlign: 'center', padding: 24 }}>Belum ada komentar warga.</td></tr>
              ) : (
                comments.map((c) => (
                  <tr key={c.id}>
                    <td className="nowrap" style={{ fontSize: 11.5 }}>{formatDateTimeWib(c.created_at)}</td>
                    <td><strong>{c.ad_title || `#${c.ad_id}`}</strong></td>
                    <td className="nowrap">
                      {c.author_name}{' '}
                      {c.is_official === 1 && <span className="pill approved">Resmi BKM</span>}
                    </td>
                    <td>{c.message}</td>
                    <td>
                      <button type="button" className="btn danger sm" onClick={() => deleteItem('comment', c.id, 'Komentar')}>Hapus</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 5: KONTROL PUBLIK, JADWAL SHOLAT & QRIS */}
      {tab === 'kontrol' && settings && (
        <form className="card" onSubmit={saveSettings} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {!canEditSettings && (
            <div className="alert info">Hanya Ketua, Sekretaris, Bendahara, atau Super Admin yang dapat menyimpan pengaturan kontrol publik.</div>
          )}

          <div>
            <h3 className="h3" style={{ marginBottom: 8 }}>1. Batasan Akses Portal Publik (Sakelar Kontrol)</h3>
            <div className="grid-2" style={{ margin: 0 }}>
              {[
                { key: 'show_kas_public', title: 'Tampilkan Section Transparansi Kas di Portal Warga', desc: 'Menampilkan saldo terverifikasi & grafik 6 bulan (tanpa data pribadi).' },
                { key: 'allow_umkm_submit', title: 'Buka Pengajuan Iklan UMKM oleh Warga', desc: 'Warga bisa mengirim form UMKM (tetap wajib moderasi BKM).' },
                { key: 'allow_service_submit', title: 'Buka Form Layanan Masjid & Aspirasi Privat', desc: 'Warga bisa mengajukan tiket layanan & masukan.' },
                { key: 'allow_comments', title: 'Aktifkan Komentar Warga pada Poster', desc: 'Warga dapat bertanya langsung di modal detail iklan.' },
              ].map((sw) => {
                const checked = Number(settings[sw.key as keyof SettingsObj]) === 1;
                return (
                  <label
                    key={sw.key}
                    style={{
                      display: 'flex',
                      gap: 10,
                      alignItems: 'flex-start',
                      padding: 12,
                      borderRadius: 14,
                      background: checked ? '#EBF4EE' : '#F8F7F4',
                      border: `1px solid ${checked ? '#B5D6C0' : '#E3DAC8'}`,
                      cursor: canEditSettings ? 'pointer' : 'default',
                    }}
                  >
                    <input
                      type="checkbox"
                      disabled={!canEditSettings}
                      checked={checked}
                      onChange={(e) => setSettings({ ...settings, [sw.key]: e.target.checked ? 1 : 0 })}
                      style={{ marginTop: 3, width: 16, height: 16, accentColor: '#1C432A' }}
                    />
                    <div>
                      <strong style={{ fontSize: 13 }}>{sw.title}</strong>
                      <div className="muted" style={{ fontSize: 11.5 }}>{sw.desc}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
            <h3 className="h3" style={{ marginBottom: 8 }}>2. Identitas Header &amp; Jadwal Sholat</h3>
            <div className="form-grid">
              <div className="field">
                <label>Judul Website Publik</label>
                <input disabled={!canEditSettings} value={settings.portal_title} onChange={(e) => setSettings({ ...settings, portal_title: e.target.value })} />
              </div>
              <div className="field">
                <label>Subjudul Website</label>
                <input disabled={!canEditSettings} value={settings.portal_subtitle} onChange={(e) => setSettings({ ...settings, portal_subtitle: e.target.value })} />
              </div>
              <div className="field">
                <label>Lokasi / Kota Sholat</label>
                <input disabled={!canEditSettings} value={settings.prayer_city} onChange={(e) => setSettings({ ...settings, prayer_city: e.target.value })} />
              </div>
              <div className="field">
                <label>Khatib Jumat Minggu Ini</label>
                <input disabled={!canEditSettings} value={settings.khatib_jumat} onChange={(e) => setSettings({ ...settings, khatib_jumat: e.target.value })} />
              </div>
              <div className="field">
                <label>Imam Jumat</label>
                <input disabled={!canEditSettings} value={settings.imam_jumat} onChange={(e) => setSettings({ ...settings, imam_jumat: e.target.value })} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 10 }}>
              {(['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'] as const).map((wkt) => (
                <div className="field" key={wkt}>
                  <label style={{ textTransform: 'capitalize' }}>{wkt}</label>
                  <input disabled={!canEditSettings} value={settings[wkt]} onChange={(e) => setSettings({ ...settings, [wkt]: e.target.value })} />
                </div>
              ))}
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
            <h3 className="h3" style={{ marginBottom: 8 }}>3. Rekening &amp; QRIS Infaq Masjid (Section Kas Publik)</h3>
            <div className="form-grid">
              <div className="field">
                <label>Nama Bank</label>
                <input disabled={!canEditSettings} value={settings.infaq_bank} onChange={(e) => setSettings({ ...settings, infaq_bank: e.target.value })} />
              </div>
              <div className="field">
                <label>Nomor Rekening</label>
                <input disabled={!canEditSettings} value={settings.infaq_rekening} onChange={(e) => setSettings({ ...settings, infaq_rekening: e.target.value })} />
              </div>
              <div className="field">
                <label>Atas Nama</label>
                <input disabled={!canEditSettings} value={settings.infaq_atas_nama} onChange={(e) => setSettings({ ...settings, infaq_atas_nama: e.target.value })} />
              </div>
              <div className="field">
                <label>Upload Gambar QRIS (Opsional)</label>
                <input
                  type="file"
                  disabled={!canEditSettings}
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      const dataUrl = await compressImage(f, 420, 420);
                      setSettings({ ...settings, qris_url: dataUrl });
                      notify('Gambar QRIS siap disimpan.', 'info');
                    } catch (err) {
                      notify(err instanceof Error ? err.message : 'Gagal membaca QRIS.', 'error');
                    }
                  }}
                />
              </div>
            </div>
          </div>

          {canEditSettings && (
            <div>
              <button type="submit" className="btn" disabled={busy}>
                {busy ? 'Menyimpan…' : 'Simpan Pengaturan Portal Publik'}
              </button>
            </div>
          )}
        </form>
      )}

      {/* Modal Tambah / Edit Poster */}
      {showAdForm && (
        <div className="modal-backdrop">
          <form className="modal-card" onSubmit={saveAd}>
            <div className="modal-head">
              <h3 className="h3" style={{ color: '#fff' }}>
                {adForm.id > 0 ? 'Edit Poster' : 'Tambah Poster Baru'} ({adForm.ad_group === 'program' ? 'Program Masjid' : 'UMKM Warga'})
              </h3>
              <button type="button" className="drawer-close" onClick={() => setShowAdForm(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="field">
                  <label>Judul Poster *</label>
                  <input required value={adForm.title} onChange={(e) => setAdForm({ ...adForm, title: e.target.value })} />
                </div>
                <div className="field">
                  <label>Kategori *</label>
                  <input required value={adForm.category} onChange={(e) => setAdForm({ ...adForm, category: e.target.value })} />
                </div>
                <div className="field">
                  <label>Subjudul / Jadwal / Lokasi</label>
                  <input value={adForm.subtitle} onChange={(e) => setAdForm({ ...adForm, subtitle: e.target.value })} />
                </div>
                <div className="field">
                  <label>Label Badge</label>
                  <input value={adForm.badge_label} onChange={(e) => setAdForm({ ...adForm, badge_label: e.target.value })} />
                </div>
                <div className="field">
                  <label>Info Harga / Label Kanan</label>
                  <input value={adForm.price_label} onChange={(e) => setAdForm({ ...adForm, price_label: e.target.value })} />
                </div>
                <div className="field">
                  <label>Urutan Tampil</label>
                  <input type="number" min={1} value={adForm.sort_order} onChange={(e) => setAdForm({ ...adForm, sort_order: Number(e.target.value || 1) })} />
                </div>
                <div className="field">
                  <label>Nama Kontak / Panitia</label>
                  <input value={adForm.contact_name} onChange={(e) => setAdForm({ ...adForm, contact_name: e.target.value })} />
                </div>
                <div className="field">
                  <label>No. WhatsApp (Opsional)</label>
                  <input placeholder="0812..." value={adForm.contact_wa} onChange={(e) => setAdForm({ ...adForm, contact_wa: e.target.value })} />
                </div>
                <div className="field">
                  <label>Status Tayang</label>
                  <RoundedSelect
                    value={adForm.status}
                    onChange={(v) => setAdForm({ ...adForm, status: v as AdRow['status'] })}
                    options={[
                      { value: 'approved', label: 'Tayang (Approved)' },
                      { value: 'pending', label: 'Menunggu (Pending)' },
                      { value: 'rejected', label: 'Ditolak (Rejected)' },
                    ]}
                    searchable={false}
                    ariaLabel="Status tayang poster"
                  />
                </div>
                <div className="field">
                  <label>Upload Gambar Poster (16:9)</label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const dataUrl = await compressImage(f, 720, 405);
                        setAdForm((prev) => ({ ...prev, image_url: dataUrl }));
                        notify('Gambar poster dikompresi 16:9 & siap disimpan.', 'info');
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Gagal memproses gambar.', 'error');
                      }
                    }}
                  />
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label>Deskripsi Lengkap *</label>
                  <textarea rows={3} required value={adForm.description} onChange={(e) => setAdForm({ ...adForm, description: e.target.value })} />
                </div>
              </div>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn neutral" onClick={() => setShowAdForm(false)}>Batal</button>
              <button type="submit" className="btn" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan Poster'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Tanggapi Tiket */}
      {replyTarget && (
        <div className="modal-backdrop">
          <form className="modal-card" style={{ maxWidth: 480 }} onSubmit={submitTicketReply}>
            <div className="modal-head">
              <h3 className="h3" style={{ color: '#fff' }}>Tanggapi Tiket {replyTarget.ticket_code}</h3>
              <button type="button" className="drawer-close" onClick={() => setReplyTarget(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ margin: '0 0 8px', fontWeight: 700 }}>{replyTarget.subject}</p>
              <p className="muted" style={{ marginBottom: 12 }}>{replyTarget.message}</p>
              <div className="field">
                <label>Status Tiket</label>
                <RoundedSelect
                  value={replyStatus}
                  onChange={(v) => setReplyStatus(v as ReqRow['status'])}
                  options={[
                    { value: 'menunggu', label: 'Menunggu' },
                    { value: 'diproses', label: 'Diproses' },
                    { value: 'selesai', label: 'Selesai' },
                    { value: 'ditolak', label: 'Ditolak' },
                  ]}
                  searchable={false}
                  ariaLabel="Status tiket"
                />
              </div>
              <div className="field">
                <label>Balasan Resmi BKM (tampil saat warga melacak kode tiket)</label>
                <textarea rows={3} value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Contoh: Insya Allah aula tersedia, silakan koordinasi dengan sekretaris..." />
              </div>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn neutral" onClick={() => setReplyTarget(null)}>Batal</button>
              <button type="submit" className="btn" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan Tanggapan'}</button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
