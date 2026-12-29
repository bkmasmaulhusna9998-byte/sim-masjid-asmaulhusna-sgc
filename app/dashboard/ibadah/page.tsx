'use client';

import { FormEvent, useEffect, useState } from 'react';
import RoundedSelect from '@/components/rounded-select';
import { useToast } from '@/components/toast-provider';
import { formatDateTimeWib, formatTanggal } from '@/lib/format';
import { getAll30Designs } from '@/lib/ig-designs';

type CityOpt = { id: string; name: string; lat: number; lng: number };
type PrayerObj = {
  date_str: string;
  city_id: string;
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
  notes: string;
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
  auto_post_ig: number;
  is_active: number;
};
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
  is_jumat_berkah: number;
  jb_target_porsi: number;
  jb_terkumpul_porsi: number;
  auto_post_ig: number;
};
type IgLog = {
  id: number;
  post_type: string;
  target_date: string;
  design_day: number;
  status: string;
  ig_media_id: string;
  error_message: string;
  created_at: string;
};

function compressPoster(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar valid.'));
      img.onload = () => {
        const w = 720, h = 405;
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) return reject(new Error('Canvas tidak didukung.'));
        const r = img.width / img.height, tr = w / h;
        let sx = 0, sy = 0, sw = img.width, sh = img.height;
        if (r > tr) { sw = img.height * tr; sx = (img.width - sw) / 2; }
        else { sh = img.width / tr; sy = (img.height - sh) / 2; }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const ALL_30_DESIGNS = getAll30Designs();

export default function IbadahProgramPage() {
  const { notify, askConfirm } = useToast();
  const [tab, setTab] = useState<'sholat' | 'kajian' | 'program' | 'ig'>('sholat');
  const [cities, setCities] = useState<CityOpt[]>([]);
  const [prayerToday, setPrayerToday] = useState<PrayerObj | null>(null);
  const [prayerTomorrow, setPrayerTomorrow] = useState<PrayerObj | null>(null);
  const [fridays, setFridays] = useState<FridayRow[]>([]);
  const [kajians, setKajians] = useState<KajianRow[]>([]);
  const [programs, setPrograms] = useState<AdRow[]>([]);
  const [settings, setSettings] = useState<Record<string, unknown> | null>(null);
  const [igConfigured, setIgConfigured] = useState(false);
  const [igLogs, setIgLogs] = useState<IgLog[]>([]);
  const [busy, setBusy] = useState(false);

  const [selectedDay, setSelectedDay] = useState(1);
  const [postingIg, setPostingIg] = useState(false);

  const [friModal, setFriModal] = useState(false);
  const [friForm, setFriForm] = useState({ id: 0, friday_date: '', khatib: '', imam: '', muadzin: '', bilal: '', theme: '', notes: '' });

  const [kajModal, setKajModal] = useState(false);
  const [kajForm, setKajForm] = useState({
    id: 0, title: '', ustadz: '', day_of_week: 'Ahad', time_label: '05:30 - 06:45 WIB',
    location: 'Ruang Utama Masjid', audience: 'Umum', description: '', auto_post_ig: 1, is_active: 1,
  });

  const [progModal, setProgModal] = useState(false);
  const [progForm, setProgForm] = useState({
    id: 0, ad_group: 'program' as 'program' | 'umkm', category: 'PHBI & Syiar', title: '', subtitle: '',
    description: '', price_label: '', contact_name: 'Pengurus BKM', contact_wa: '', image_url: '',
    badge_label: 'PROGRAM MASJID', cta_url: '', status: 'approved' as 'approved' | 'pending' | 'rejected',
    sort_order: 1, is_jumat_berkah: 0, jb_target_porsi: 120, jb_terkumpul_porsi: 0, auto_post_ig: 1,
  });

  async function loadAll(refreshPrayer = false) {
    try {
      const [ibRes, pubRes, igRes] = await Promise.all([
        fetch(`/api/internal/ibadah${refreshPrayer ? '?refresh=1' : ''}`, { cache: 'no-store' }),
        fetch('/api/internal/publik', { cache: 'no-store' }),
        fetch('/api/internal/ig', { cache: 'no-store' }),
      ]);
      const [ib, pub, ig] = await Promise.all([ibRes.json(), pubRes.json(), igRes.json()]);
      if (ibRes.ok) {
        setCities((ib.cities ?? []) as CityOpt[]);
        setPrayerToday(ib.prayerToday as PrayerObj);
        setPrayerTomorrow(ib.prayerTomorrow as PrayerObj);
        setFridays((ib.fridays ?? []) as FridayRow[]);
        setKajians((ib.kajians ?? []) as KajianRow[]);
        const tmr = String(ib.prayerTomorrow?.date_str || '');
        if (tmr.length >= 10) {
          const dNum = ((Number(tmr.slice(8, 10)) - 1) % 30) + 1;
          setSelectedDay(dNum);
        }
      }
      if (pubRes.ok) {
        setPrograms(((pub.ads ?? []) as AdRow[]).filter((a) => a.ad_group === 'program'));
        setSettings((pub.settings ?? null) as Record<string, unknown> | null);
      }
      if (igRes.ok) {
        setIgConfigured(Boolean(ig.configured));
        setIgLogs((ig.logs ?? []) as IgLog[]);
      }
    } catch {
      notify('Gagal memuat data Ibadah & Program.', 'error');
    }
  }

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get('tab');
    if (t === 'sholat' || t === 'kajian' || t === 'program' || t === 'ig') setTab(t);
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveSettingsPatch(patch: Record<string, unknown>) {
    if (!settings) return;
    setBusy(true);
    try {
      const merged = { ...settings, ...patch };
      const r = await fetch('/api/internal/publik', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'settings', data: merged }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Gagal menyimpan pengaturan.');
      notify('Pengaturan disimpan & disinkronkan!', 'success');
      await loadAll(true);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function saveFriday(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const isEdit = friForm.id > 0;
    const r = await fetch('/api/internal/ibadah', {
      method: isEdit ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'friday', id: friForm.id, data: friForm }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return notify(d.error || 'Gagal menyimpan jadwal Jumat.', 'error');
    setFriModal(false);
    notify('Jadwal petugas Jumat tersimpan.', 'success');
    await loadAll();
  }

  async function saveKajian(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const isEdit = kajForm.id > 0;
    const r = await fetch('/api/internal/ibadah', {
      method: isEdit ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'kajian', id: kajForm.id, data: kajForm }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return notify(d.error || 'Gagal menyimpan kajian.', 'error');
    setKajModal(false);
    notify('Jadwal kajian rutinan tersimpan.', 'success');
    await loadAll();
  }

  async function saveProgram(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const isEdit = progForm.id > 0;
    const r = await fetch('/api/internal/publik', {
      method: isEdit ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(isEdit ? { kind: 'ad_edit', id: progForm.id, data: progForm } : progForm),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return notify(d.error || 'Gagal menyimpan program.', 'error');
    setProgModal(false);
    notify('Poster program masjid tersimpan.', 'success');
    await loadAll();
  }

  async function removeIbadah(kind: 'friday' | 'kajian', id: number, label: string) {
    const ok = await askConfirm({ title: `Hapus ${label}?`, message: 'Data akan dihapus permanen.', confirmText: 'Hapus', danger: true });
    if (!ok) return;
    const r = await fetch(`/api/internal/ibadah?kind=${kind}&id=${id}`, { method: 'DELETE' });
    if (!r.ok) return notify('Gagal menghapus.', 'error');
    notify(`${label} dihapus.`, 'info');
    await loadAll();
  }

  async function removeProgram(id: number, label: string) {
    const ok = await askConfirm({ title: `Hapus ${label}?`, message: 'Poster program ini akan dihapus dari website.', confirmText: 'Hapus', danger: true });
    if (!ok) return;
    const r = await fetch(`/api/internal/publik?kind=ad&id=${id}`, { method: 'DELETE' });
    if (!r.ok) return notify('Gagal menghapus.', 'error');
    notify(`${label} dihapus.`, 'info');
    await loadAll();
  }

  async function publishIgNow(payload: { postType: 'sholat' | 'kajian' | 'program'; refId?: number; date?: string; day?: number; caption?: string }) {
    setPostingIg(true);
    try {
      const r = await fetch('/api/internal/ig', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const d = await r.json();
      if (d.ok) {
        notify('Story Instagram berhasil diterbitkan!', 'success');
      } else {
        notify(d.error || 'Tercatat di log. Gunakan tombol Unduh PNG jika API IG belum ditautkan.', 'info');
      }
      await loadAll();
    } catch {
      notify('Gagal menghubungi endpoint Instagram.', 'error');
    } finally {
      setPostingIg(false);
    }
  }

  const renderDate = prayerTomorrow?.date_str || prayerToday?.date_str || '';
  const sholatPreviewUrl = `/api/ig/render?type=sholat&date=${encodeURIComponent(renderDate)}&day=${selectedDay}`;
  const activeDesign = ALL_30_DESIGNS[selectedDay - 1] ?? ALL_30_DESIGNS[0];

  return (
    <main className="content">
      <div className="row" style={{ marginBottom: 14 }}>
        <div>
          <p className="eyebrow">MENU 2 • IBADAH, PROGRAM &amp; SYIAR</p>
          <h1 className="h1">Ibadah, Program &amp; Auto-Post IG</h1>
          <p className="muted">Jadwal sholat online Kemenag RI, petugas Jumat, ngaji rutinan, PHBI &amp; Jumat Berkah, serta Auto-Post IG Story.</p>
        </div>
      </div>

      <div className="chip-row" style={{ marginBottom: 16 }}>
        {[
          { id: 'sholat', label: '🕌 Sholat Online & Jumat' },
          { id: 'kajian', label: `📖 Kajian Rutin (${kajians.length})` },
          { id: 'program', label: `📢 Program, PHBI & Jumat Berkah (${programs.length})` },
          { id: 'ig', label: '📸 Auto-Post IG (30 Desain)' },
        ].map((t) => (
          <button key={t.id} type="button" className={`chip ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id as typeof tab)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'sholat' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="row" style={{ marginBottom: 12 }}>
              <div>
                <h3 className="h3">Jadwal Sholat Online Resmi Kemenag RI</h3>
                <p className="muted" style={{ fontSize: 12 }}>
                  Otomatis diperbarui setiap hari dari server Kemenag RI (cadangan Aladhan) &amp; di-cache di Turso.
                </p>
              </div>
              <button type="button" className="btn secondary sm" disabled={busy} onClick={() => loadAll(true)}>
                🔄 Sinkronkan Online
              </button>
            </div>

            {settings && (
              <div className="form-grid" style={{ marginBottom: 14 }}>
                <div className="field">
                  <label>Pilih Kota / Kabupaten (Kemenag RI)</label>
                  <RoundedSelect
                    value={String(settings.prayer_city_id || '1217')}
                    onChange={(v) => {
                      const found = cities.find((c) => c.id === v);
                      void saveSettingsPatch({ prayer_city_id: v, prayer_city: found?.name || 'Kab. Subang' });
                    }}
                    options={cities.map((c) => ({ value: c.id, label: c.name }))}
                    ariaLabel="Kota Kemenag RI"
                  />
                </div>
                <div className="field">
                  <label>Koreksi Menit Azan Masjid (Opsional, misal 0 atau +1)</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      type="number"
                      min={-15}
                      max={15}
                      value={Number(settings.prayer_offset_min ?? 0)}
                      onChange={(e) => setSettings({ ...settings, prayer_offset_min: Number(e.target.value || 0) })}
                    />
                    <button
                      type="button"
                      className="btn sm"
                      disabled={busy}
                      onClick={() => saveSettingsPatch({ prayer_offset_min: Number(settings.prayer_offset_min ?? 0) })}
                    >
                      Simpan
                    </button>
                  </div>
                </div>
              </div>
            )}

            {prayerToday && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 8 }}>
                {[
                  ['Imsak', prayerToday.imsak],
                  ['Subuh', prayerToday.subuh],
                  ['Dzuhur', prayerToday.dzuhur],
                  ['Ashar', prayerToday.ashar],
                  ['Maghrib', prayerToday.maghrib],
                  ['Isya', prayerToday.isya],
                ].map(([n, t]) => (
                  <div key={n} style={{ padding: 10, borderRadius: 12, background: '#FAF5EB', border: '1px solid #E3DAC8', textAlign: 'center' }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#6B5C3A' }}>{n}</div>
                    <div style={{ fontWeight: 800, fontSize: 16, color: '#1C432A' }}>{t}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div className="row" style={{ marginBottom: 12 }}>
              <div>
                <h3 className="h3">Jadwal Petugas Sholat Jumat</h3>
                <p className="muted" style={{ fontSize: 12 }}>Petugas Jumat terdekat otomatis tampil di bawah jadwal sholat pada website warga.</p>
              </div>
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  setFriForm({ id: 0, friday_date: prayerToday?.date_str || '', khatib: '', imam: '', muadzin: '', bilal: '', theme: '', notes: '' });
                  setFriModal(true);
                }}
              >
                + Tambah Jadwal Jumat
              </button>
            </div>
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>Tanggal Jumat</th>
                    <th>Khatib</th>
                    <th>Imam</th>
                    <th>Muadzin &amp; Bilal</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {fridays.length === 0 ? (
                    <tr><td colSpan={5} className="muted" style={{ textAlign: 'center', padding: 20 }}>Belum ada jadwal petugas Jumat.</td></tr>
                  ) : (
                    fridays.map((f) => (
                      <tr key={f.id}>
                        <td className="nowrap"><strong>{formatTanggal(f.friday_date)}</strong></td>
                        <td><strong>{f.khatib}</strong>{f.theme ? <div className="muted" style={{ fontSize: 11 }}>{f.theme}</div> : null}</td>
                        <td>{f.imam || '—'}</td>
                        <td style={{ fontSize: 12 }}>M: {f.muadzin || '—'} • B: {f.bilal || '—'}</td>
                        <td className="nowrap">
                          <div className="actions">
                            <button type="button" className="btn secondary sm" onClick={() => { setFriForm({ ...f }); setFriModal(true); }}>Edit</button>
                            <button type="button" className="btn danger sm" onClick={() => removeIbadah('friday', f.id, f.khatib)}>Hapus</button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'kajian' && (
        <div className="card">
          <div className="row" style={{ marginBottom: 12 }}>
            <div>
              <h3 className="h3">Jadwal Ngaji &amp; Kajian Rutinan</h3>
              <p className="muted" style={{ fontSize: 12 }}>Kajian bertanda Auto-IG akan otomatis diposting ke Story Instagram H-1 malam (pukul 22:30 WIB).</p>
            </div>
            <button
              type="button"
              className="btn sm"
              onClick={() => {
                setKajForm({
                  id: 0, title: '', ustadz: '', day_of_week: 'Ahad', time_label: '05:30 - 06:45 WIB',
                  location: 'Ruang Utama Masjid', audience: 'Umum', description: '', auto_post_ig: 1, is_active: 1,
                });
                setKajModal(true);
              }}
            >
              + Tambah Kajian Rutin
            </button>
          </div>
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Hari &amp; Waktu</th>
                  <th>Nama Kajian &amp; Pemateri</th>
                  <th>Auto-Post IG</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {kajians.map((k) => (
                  <tr key={k.id}>
                    <td className="nowrap">
                      <span className="pill approved">{k.day_of_week}</span>
                      <div className="muted" style={{ fontSize: 11.5, marginTop: 3 }}>{k.time_label}</div>
                    </td>
                    <td>
                      <strong>{k.title}</strong>
                      <div className="muted" style={{ fontSize: 11.5 }}>👤 {k.ustadz} • 📍 {k.location}</div>
                    </td>
                    <td>
                      <span className={`pill ${k.auto_post_ig === 1 ? 'gold' : 'rejected'}`}>
                        {k.auto_post_ig === 1 ? 'Auto IG Story' : 'Web Saja'}
                      </span>
                    </td>
                    <td className="nowrap">
                      <div className="actions">
                        <a href={`/api/ig/render?type=kajian&id=${k.id}`} download={`story-kajian-${k.id}.png`} className="btn gold sm">⬇ PNG</a>
                        <button
                          type="button"
                          className="btn sm"
                          disabled={postingIg}
                          onClick={() => publishIgNow({ postType: 'kajian', refId: k.id, caption: `${k.title} bersama ${k.ustadz} (${k.day_of_week}, ${k.time_label})` })}
                        >
                          📸 Post IG
                        </button>
                        <button type="button" className="btn secondary sm" onClick={() => { setKajForm({ ...k }); setKajModal(true); }}>Edit</button>
                        <button type="button" className="btn danger sm" onClick={() => removeIbadah('kajian', k.id, k.title)}>Hapus</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'program' && (
        <div className="card">
          <div className="row" style={{ marginBottom: 12 }}>
            <div>
              <h3 className="h3">Poster Program Masjid, PHBI &amp; Jumat Berkah</h3>
              <p className="muted" style={{ fontSize: 12 }}>Tampil sebagai 3 poster sejajar paling atas di website warga. Aktifkan mode Jumat Berkah untuk progres porsi pekanan.</p>
            </div>
            <button
              type="button"
              className="btn sm"
              onClick={() => {
                setProgForm({
                  id: 0, ad_group: 'program', category: 'PHBI & Syiar', title: '', subtitle: '',
                  description: '', price_label: '', contact_name: 'Pengurus BKM', contact_wa: '', image_url: '',
                  badge_label: 'PROGRAM MASJID', cta_url: '', status: 'approved', sort_order: programs.length + 1,
                  is_jumat_berkah: 0, jb_target_porsi: 120, jb_terkumpul_porsi: 0, auto_post_ig: 1,
                });
                setProgModal(true);
              }}
            >
              + Tambah Program / Jumat Berkah
            </button>
          </div>
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Urutan</th>
                  <th>Judul &amp; Kategori</th>
                  <th>Jumat Berkah / Info</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {programs.map((p) => (
                  <tr key={p.id}>
                    <td className="nowrap"><strong>#{p.sort_order}</strong></td>
                    <td>
                      <strong>{p.title}</strong>
                      <div className="muted" style={{ fontSize: 11.5 }}>{p.category} {p.subtitle ? `• ${p.subtitle}` : ''}</div>
                    </td>
                    <td style={{ fontSize: 12 }}>
                      {p.is_jumat_berkah === 1 ? (
                        <span className="pill gold">🍱 {p.jb_terkumpul_porsi}/{p.jb_target_porsi} porsi</span>
                      ) : (
                        <span>{p.price_label || 'Program Umum'}</span>
                      )}
                    </td>
                    <td><span className={`pill ${p.status}`}>{p.status === 'approved' ? 'Tayang' : p.status}</span></td>
                    <td className="nowrap">
                      <div className="actions">
                        <a href={`/api/ig/render?type=program&id=${p.id}`} download={`story-program-${p.id}.png`} className="btn gold sm">⬇ PNG</a>
                        <button
                          type="button"
                          className="btn sm"
                          disabled={postingIg}
                          onClick={() => publishIgNow({ postType: 'program', refId: p.id, caption: `${p.title} — ${p.subtitle}` })}
                        >
                          📸 Post IG
                        </button>
                        <button type="button" className="btn secondary sm" onClick={() => { setProgForm({ ...p }); setProgModal(true); }}>Edit</button>
                        <button type="button" className="btn danger sm" onClick={() => removeProgram(p.id, p.title)}>Hapus</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'ig' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="alert info">
            <strong>Jadwal Cron Otomatis: Setiap malam pukul 22:30 WIB (sebelum 23:00 WIB)</strong> — Sistem otomatis merender &amp; menerbitkan IG Story <strong>Jadwal Sholat besok (30 desain bergantian tiap hari &amp; berulang bulan berikutnya)</strong>, Story <strong>Ngaji Rutinan</strong>, <strong>Program Masjid</strong>, dan <strong>Bantu UMKM SGC</strong>. <strong>Kas Masjid dikecualikan permanen</strong> (khusus pengunjung website).
          </div>

          <div className="grid-2" style={{ margin: 0 }}>
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="row">
                <div>
                  <h3 className="h3">Pilih Desain Jadwal Sholat (Hari 1 – 30)</h3>
                  <p className="muted" style={{ fontSize: 12 }}>Tema aktif: <strong>#{selectedDay} {activeDesign.name}</strong> ({activeDesign.layout})</p>
                </div>
                <span className={`pill ${igConfigured ? 'approved' : 'pending'}`}>
                  {igConfigured ? 'API IG Terhubung ✓' : 'API IG Belum Diisi'}
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 6 }}>
                {ALL_30_DESIGNS.map((d) => (
                  <button
                    key={d.day}
                    type="button"
                    onClick={() => setSelectedDay(d.day)}
                    style={{
                      padding: '8px 4px',
                      borderRadius: 10,
                      border: selectedDay === d.day ? '2px solid #1C432A' : '1px solid #DED5C3',
                      background: selectedDay === d.day ? '#1C432A' : d.bgStart,
                      color: selectedDay === d.day ? '#F3E5BE' : d.textPrimary,
                      fontWeight: 800,
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                    title={`Desain #${d.day}: ${d.name}`}
                  >
                    {d.day}
                  </button>
                ))}
              </div>

              {settings && (
                <div style={{ borderTop: '1px solid var(--line)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="field" style={{ marginBottom: 4 }}>
                    <label>Handle Instagram Masjid (tampil di footer poster)</label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        value={String(settings.ig_handle || '@masjidasmaulhusna')}
                        onChange={(e) => setSettings({ ...settings, ig_handle: e.target.value })}
                      />
                      <button type="button" className="btn sm" disabled={busy} onClick={() => saveSettingsPatch({ ig_handle: settings.ig_handle })}>
                        Simpan
                      </button>
                    </div>
                  </div>

                  {[
                    { key: 'ig_auto_sholat', label: 'Auto-Post IG Story Jadwal Sholat (Setiap malam 22:30 WIB)' },
                    { key: 'ig_auto_kajian', label: 'Auto-Post IG Story Ngaji / Kajian Rutinan (H-1 Malam)' },
                    { key: 'ig_auto_program', label: 'Auto-Post IG Story Program Masjid, PHBI & Jumat Berkah' },
                    { key: 'ig_auto_umkm', label: 'Auto-Post IG Story Bantu UMKM Warga SGC (yang disetujui)' },
                  ].map((sw) => {
                    const checked = Number(settings[sw.key] ?? 1) === 1;
                    return (
                      <label key={sw.key} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => saveSettingsPatch({ [sw.key]: e.target.checked ? 1 : 0 })}
                          style={{ width: 16, height: 16, accentColor: '#1C432A' }}
                        />
                        <span>{sw.label}</span>
                      </label>
                    );
                  })}

                  <div style={{ padding: '9px 12px', borderRadius: 12, background: '#FDF2F2', border: '1px solid #F5C2C0', fontSize: 11.5, color: '#991B1B', fontWeight: 700 }}>
                    🔒 Transparansi Kas Masjid: TERKUNCI KHUSUS WEBSITE (tidak akan pernah diposting ke Instagram).
                  </div>
                </div>
              )}

              {!igConfigured && (
                <div style={{ padding: 12, borderRadius: 12, background: '#FAF5EB', border: '1px solid #E3DAC8', fontSize: 11.5, lineHeight: 1.55 }}>
                  <strong>Cara Aktifkan Auto-Publish Langsung ke IG:</strong> Tambahkan variabel <code>IG_USER_ID</code> &amp; <code>IG_ACCESS_TOKEN</code> (dari Meta Developer / Instagram Business API) di <strong>Vercel → Settings → Environment Variables</strong>. Tanpa API pun Anda tetap bisa klik <strong>Unduh PNG 1080×1920</strong> di kanan untuk langsung upload ke IG Story!
                </div>
              )}
            </div>

            <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
              <h3 className="h3" style={{ alignSelf: 'flex-start' }}>Pratinjau IG Story 1080×1920 (H+1: {renderDate})</h3>
              <img
                src={sholatPreviewUrl}
                alt={`Preview IG Story Desain #${selectedDay}`}
                style={{
                  width: 260,
                  aspectRatio: '9 / 16',
                  objectFit: 'cover',
                  borderRadius: 22,
                  border: '2px solid #C3AB74',
                  boxShadow: '0 14px 32px rgba(14,38,24,0.2)',
                  background: '#0E2618',
                }}
              />
              <div className="actions" style={{ justifyContent: 'center' }}>
                <a href={sholatPreviewUrl} download={`jadwal-sholat-desain-${selectedDay}.png`} className="btn gold sm">
                  ⬇ Unduh PNG 1080×1920
                </a>
                <button
                  type="button"
                  className="btn sm"
                  disabled={postingIg}
                  onClick={() => publishIgNow({ postType: 'sholat', date: renderDate, day: selectedDay })}
                >
                  {postingIg ? 'Memposting…' : '📸 Post ke IG Sekarang'}
                </button>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 className="h3" style={{ marginBottom: 10 }}>Riwayat Auto-Post Instagram</h3>
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>Waktu</th>
                    <th>Jenis</th>
                    <th>Target / Desain</th>
                    <th>Status</th>
                    <th>Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {igLogs.length === 0 ? (
                    <tr><td colSpan={5} className="muted" style={{ textAlign: 'center', padding: 18 }}>Belum ada riwayat auto-post.</td></tr>
                  ) : (
                    igLogs.map((l) => (
                      <tr key={l.id}>
                        <td className="nowrap" style={{ fontSize: 11.5 }}>{formatDateTimeWib(l.created_at)}</td>
                        <td className="nowrap"><span className="pill gold">{l.post_type.toUpperCase()}</span></td>
                        <td className="nowrap" style={{ fontSize: 12 }}>{l.target_date || '—'} • Desain #{l.design_day}</td>
                        <td><span className={`pill ${l.status === 'published' ? 'approved' : l.status === 'failed' ? 'rejected' : 'pending'}`}>{l.status}</span></td>
                        <td style={{ fontSize: 11.5 }}>{l.ig_media_id ? `Media ID: ${l.ig_media_id}` : l.error_message || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {friModal && (
        <div className="modal-backdrop">
          <form className="modal-card" style={{ maxWidth: 520 }} onSubmit={saveFriday}>
            <div className="modal-head">
              <h3 className="h3" style={{ color: '#fff' }}>{friForm.id ? 'Edit' : 'Tambah'} Jadwal Petugas Jumat</h3>
              <button type="button" className="drawer-close" onClick={() => setFriModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="field"><label>Tanggal Jumat *</label><input type="date" required value={friForm.friday_date} onChange={(e) => setFriForm({ ...friForm, friday_date: e.target.value })} /></div>
                <div className="field"><label>Khatib *</label><input required value={friForm.khatib} onChange={(e) => setFriForm({ ...friForm, khatib: e.target.value })} /></div>
                <div className="field"><label>Imam</label><input value={friForm.imam} onChange={(e) => setFriForm({ ...friForm, imam: e.target.value })} /></div>
                <div className="field"><label>Muadzin</label><input value={friForm.muadzin} onChange={(e) => setFriForm({ ...friForm, muadzin: e.target.value })} /></div>
                <div className="field"><label>Bilal</label><input value={friForm.bilal} onChange={(e) => setFriForm({ ...friForm, bilal: e.target.value })} /></div>
                <div className="field"><label>Tema Khutbah (Opsional)</label><input value={friForm.theme} onChange={(e) => setFriForm({ ...friForm, theme: e.target.value })} /></div>
              </div>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn neutral" onClick={() => setFriModal(false)}>Batal</button>
              <button type="submit" className="btn" disabled={busy}>Simpan</button>
            </div>
          </form>
        </div>
      )}

      {kajModal && (
        <div className="modal-backdrop">
          <form className="modal-card" style={{ maxWidth: 560 }} onSubmit={saveKajian}>
            <div className="modal-head">
              <h3 className="h3" style={{ color: '#fff' }}>{kajForm.id ? 'Edit' : 'Tambah'} Jadwal Kajian / Ngaji Rutinan</h3>
              <button type="button" className="drawer-close" onClick={() => setKajModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="field"><label>Nama Kajian / Ngaji *</label><input required value={kajForm.title} onChange={(e) => setKajForm({ ...kajForm, title: e.target.value })} /></div>
                <div className="field"><label>Nama Ustadz / Pengajar *</label><input required value={kajForm.ustadz} onChange={(e) => setKajForm({ ...kajForm, ustadz: e.target.value })} /></div>
                <div className="field">
                  <label>Hari Rutin *</label>
                  <RoundedSelect
                    value={kajForm.day_of_week}
                    onChange={(v) => setKajForm({ ...kajForm, day_of_week: v })}
                    options={['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Ahad'].map((d) => ({ value: d, label: d }))}
                    searchable={false}
                    ariaLabel="Hari rutin kajian"
                  />
                </div>
                <div className="field"><label>Jam / Waktu *</label><input required value={kajForm.time_label} onChange={(e) => setKajForm({ ...kajForm, time_label: e.target.value })} /></div>
                <div className="field"><label>Lokasi</label><input value={kajForm.location} onChange={(e) => setKajForm({ ...kajForm, location: e.target.value })} /></div>
                <div className="field"><label>Peserta</label><input value={kajForm.audience} onChange={(e) => setKajForm({ ...kajForm, audience: e.target.value })} /></div>
                <div className="field" style={{ gridColumn: '1 / -1' }}><label>Deskripsi Singkat</label><textarea rows={2} value={kajForm.description} onChange={(e) => setKajForm({ ...kajForm, description: e.target.value })} /></div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 700 }}>
                  <input type="checkbox" checked={kajForm.auto_post_ig === 1} onChange={(e) => setKajForm({ ...kajForm, auto_post_ig: e.target.checked ? 1 : 0 })} />
                  <span>Otomatis post IG Story (H-1 Malam)</span>
                </label>
              </div>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn neutral" onClick={() => setKajModal(false)}>Batal</button>
              <button type="submit" className="btn" disabled={busy}>Simpan</button>
            </div>
          </form>
        </div>
      )}

      {progModal && (
        <div className="modal-backdrop">
          <form className="modal-card" onSubmit={saveProgram}>
            <div className="modal-head">
              <h3 className="h3" style={{ color: '#fff' }}>{progForm.id ? 'Edit' : 'Tambah'} Program Masjid / PHBI / Jumat Berkah</h3>
              <button type="button" className="drawer-close" onClick={() => setProgModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="field"><label>Judul Program *</label><input required value={progForm.title} onChange={(e) => setProgForm({ ...progForm, title: e.target.value })} /></div>
                <div className="field"><label>Kategori *</label><input required value={progForm.category} onChange={(e) => setProgForm({ ...progForm, category: e.target.value })} /></div>
                <div className="field"><label>Subjudul / Jadwal</label><input value={progForm.subtitle} onChange={(e) => setProgForm({ ...progForm, subtitle: e.target.value })} /></div>
                <div className="field"><label>Label Pojok Kanan</label><input value={progForm.price_label} onChange={(e) => setProgForm({ ...progForm, price_label: e.target.value })} /></div>
                <div className="field"><label>Panitia / Penanggung Jawab</label><input value={progForm.contact_name} onChange={(e) => setProgForm({ ...progForm, contact_name: e.target.value })} /></div>
                <div className="field"><label>Urutan Tampil (1-3 paling atas)</label><input type="number" min={1} value={progForm.sort_order} onChange={(e) => setProgForm({ ...progForm, sort_order: Number(e.target.value || 1) })} /></div>

                <label style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, background: '#FAF5EB', border: '1px solid #E3DAC8', fontWeight: 700, fontSize: 13 }}>
                  <input type="checkbox" checked={progForm.is_jumat_berkah === 1} onChange={(e) => setProgForm({ ...progForm, is_jumat_berkah: e.target.checked ? 1 : 0 })} />
                  <span>🍱 Aktifkan Mode Progres Program Jumat Berkah (Target &amp; Porsi Terkumpul)</span>
                </label>

                {progForm.is_jumat_berkah === 1 && (
                  <>
                    <div className="field"><label>Target Porsi Jumat Ini</label><input type="number" min={1} value={progForm.jb_target_porsi} onChange={(e) => setProgForm({ ...progForm, jb_target_porsi: Number(e.target.value || 0) })} /></div>
                    <div className="field"><label>Porsi Terkumpul Saat Ini</label><input type="number" min={0} value={progForm.jb_terkumpul_porsi} onChange={(e) => setProgForm({ ...progForm, jb_terkumpul_porsi: Number(e.target.value || 0) })} /></div>
                  </>
                )}

                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label>Upload Gambar Poster (16:9 Opsional)</label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const url = await compressPoster(f);
                        setProgForm((prev) => ({ ...prev, image_url: url }));
                        notify('Gambar poster siap disimpan.', 'info');
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Gagal membaca gambar.', 'error');
                      }
                    }}
                  />
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}><label>Deskripsi Lengkap *</label><textarea rows={3} required value={progForm.description} onChange={(e) => setProgForm({ ...progForm, description: e.target.value })} /></div>
              </div>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn neutral" onClick={() => setProgModal(false)}>Batal</button>
              <button type="submit" className="btn" disabled={busy}>Simpan Program</button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
