'use client';

import { FormEvent, useEffect, useState } from 'react';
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
  auto_post_ig: number;
};

type CommentRow = {
  id: number;
  ad_id: number;
  ad_title: string;
  author_name: string;
  message: string;
  is_official: number;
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

export default function UmkmWargaPage() {
  const { notify, askConfirm } = useToast();
  const [tab, setTab] = useState<'umkm' | 'komentar'>('umkm');
  const [ads, setAds] = useState<AdRow[]>([]);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    id: 0, ad_group: 'umkm' as 'program' | 'umkm', category: 'Kuliner', title: '', subtitle: '',
    description: '', price_label: '', contact_name: '', contact_wa: '', image_url: '',
    badge_label: 'UMKM WARGA SGC', cta_url: '', status: 'approved' as 'approved' | 'pending' | 'rejected',
    sort_order: 1, is_jumat_berkah: 0, jb_target_porsi: 0, jb_terkumpul_porsi: 0, auto_post_ig: 1,
  });

  async function load() {
    const r = await fetch('/api/internal/publik', { cache: 'no-store' });
    const d = await r.json();
    if (r.ok) {
      setAds(((d.ads ?? []) as AdRow[]).filter((a) => a.ad_group === 'umkm'));
      setComments((d.comments ?? []) as CommentRow[]);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function setStatus(id: number, status: 'approved' | 'rejected') {
    const r = await fetch('/api/internal/publik', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'ad_status', id, status }),
    });
    if (!r.ok) return notify('Gagal mengubah status.', 'error');
    notify(status === 'approved' ? 'Iklan UMKM disetujui & tayang di website!' : 'Iklan UMKM ditolak.', status === 'approved' ? 'success' : 'info');
    await load();
  }

  async function saveUmkm(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const isEdit = form.id > 0;
    const r = await fetch('/api/internal/publik', {
      method: isEdit ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(isEdit ? { kind: 'ad_edit', id: form.id, data: form } : form),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return notify(d.error || 'Gagal menyimpan UMKM.', 'error');
    setModalOpen(false);
    notify('Iklan UMKM tersimpan.', 'success');
    await load();
  }

  async function postIgUmkm(ad: AdRow) {
    setBusy(true);
    const r = await fetch('/api/internal/ig', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postType: 'umkm', refId: ad.id, caption: `Bantu UMKM Warga SGC: ${ad.title} — ${ad.subtitle}` }),
    });
    const d = await r.json();
    setBusy(false);
    notify(d.ok ? 'Story UMKM berhasil diposting ke Instagram!' : (d.error || 'Gunakan tombol PNG untuk upload manual.'), d.ok ? 'success' : 'info');
  }

  async function deleteItem(kind: 'ad' | 'comment', id: number, label: string) {
    const ok = await askConfirm({ title: `Hapus ${label}?`, message: 'Data akan dihapus permanen.', confirmText: 'Hapus', danger: true });
    if (!ok) return;
    const r = await fetch(`/api/internal/publik?kind=${kind}&id=${id}`, { method: 'DELETE' });
    if (!r.ok) return notify('Gagal menghapus.', 'error');
    notify(`${label} dihapus.`, 'info');
    await load();
  }

  const pendingCount = ads.filter((a) => a.status === 'pending').length;

  return (
    <main className="content">
      <div className="row" style={{ marginBottom: 14 }}>
        <div>
          <p className="eyebrow">MENU 4 • EKONOMI &amp; WARGA SGC</p>
          <h1 className="h1">UMKM Warga SGC &amp; Komentar</h1>
          <p className="muted">Moderasi pengajuan iklan usaha warga, bantu promosikan ke IG Story, dan kelola komentar warga.</p>
        </div>
        <button
          type="button"
          className="btn sm"
          onClick={() => {
            setForm({
              id: 0, ad_group: 'umkm', category: 'Kuliner', title: '', subtitle: '', description: '',
              price_label: '', contact_name: '', contact_wa: '', image_url: '', badge_label: 'UMKM WARGA SGC',
              cta_url: '', status: 'approved', sort_order: ads.length + 1, is_jumat_berkah: 0, jb_target_porsi: 0,
              jb_terkumpul_porsi: 0, auto_post_ig: 1,
            });
            setModalOpen(true);
          }}
        >
          + Tambah Iklan UMKM
        </button>
      </div>

      <div className="chip-row" style={{ marginBottom: 16 }}>
        <button type="button" className={`chip ${tab === 'umkm' ? 'active' : ''}`} onClick={() => setTab('umkm')}>
          🏪 Moderasi UMKM ({ads.length}{pendingCount ? ` • ${pendingCount} baru` : ''})
        </button>
        <button type="button" className={`chip ${tab === 'komentar' ? 'active' : ''}`} onClick={() => setTab('komentar')}>
          💬 Komentar Warga ({comments.length})
        </button>
      </div>

      {tab === 'umkm' && (
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Usaha &amp; Kategori</th>
                <th>Harga &amp; Kontak WA</th>
                <th>Status</th>
                <th>Aksi &amp; Promosi IG</th>
              </tr>
            </thead>
            <tbody>
              {ads.length === 0 ? (
                <tr><td colSpan={4} className="muted" style={{ textAlign: 'center', padding: 24 }}>Belum ada iklan UMKM.</td></tr>
              ) : (
                ads.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <strong>{a.title}</strong>
                      <div className="muted" style={{ fontSize: 11.5 }}>{a.category} {a.subtitle ? `• ${a.subtitle}` : ''}</div>
                    </td>
                    <td style={{ fontSize: 12 }}>
                      <div>{a.price_label || '—'}</div>
                      <div className="muted" style={{ fontSize: 11 }}>{a.contact_name} ({a.contact_wa || '—'})</div>
                    </td>
                    <td><span className={`pill ${a.status}`}>{a.status === 'approved' ? 'Tayang' : a.status === 'pending' ? 'Menunggu' : 'Ditolak'}</span></td>
                    <td className="nowrap">
                      <div className="actions">
                        {a.status !== 'approved' && <button type="button" className="btn sm" onClick={() => setStatus(a.id, 'approved')}>Setujui</button>}
                        {a.status === 'pending' && <button type="button" className="btn danger sm" onClick={() => setStatus(a.id, 'rejected')}>Tolak</button>}
                        <a href={`/api/ig/render?type=umkm&id=${a.id}`} download={`story-umkm-${a.id}.png`} className="btn gold sm">⬇ PNG</a>
                        <button type="button" className="btn sm" disabled={busy} onClick={() => postIgUmkm(a)}>📸 IG</button>
                        <button type="button" className="btn secondary sm" onClick={() => { setForm({ ...a, is_jumat_berkah: 0, jb_target_porsi: 0, jb_terkumpul_porsi: 0 }); setModalOpen(true); }}>Edit</button>
                        <button type="button" className="btn danger sm" onClick={() => deleteItem('ad', a.id, a.title)}>Hapus</button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'komentar' && (
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Poster</th>
                <th>Pengirim</th>
                <th>Pesan</th>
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
                    <td className="nowrap">{c.author_name}</td>
                    <td>{c.message}</td>
                    <td><button type="button" className="btn danger sm" onClick={() => deleteItem('comment', c.id, 'Komentar')}>Hapus</button></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop">
          <form className="modal-card" onSubmit={saveUmkm}>
            <div className="modal-head">
              <h3 className="h3" style={{ color: '#fff' }}>{form.id ? 'Edit' : 'Tambah'} Iklan UMKM Warga SGC</h3>
              <button type="button" className="drawer-close" onClick={() => setModalOpen(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="field"><label>Judul Usaha *</label><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
                <div className="field"><label>Kategori *</label><input required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
                <div className="field"><label>Lokasi / Subjudul</label><input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} /></div>
                <div className="field"><label>Harga / Promo</label><input value={form.price_label} onChange={(e) => setForm({ ...form, price_label: e.target.value })} /></div>
                <div className="field"><label>Nama Pemilik</label><input value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} /></div>
                <div className="field"><label>Nomor WhatsApp</label><input value={form.contact_wa} onChange={(e) => setForm({ ...form, contact_wa: e.target.value })} /></div>
                <div className="field">
                  <label>Status</label>
                  <RoundedSelect
                    value={form.status}
                    onChange={(v) => setForm({ ...form, status: v as AdRow['status'] })}
                    options={[
                      { value: 'approved', label: 'Tayang (Approved)' },
                      { value: 'pending', label: 'Menunggu' },
                      { value: 'rejected', label: 'Ditolak' },
                    ]}
                    searchable={false}
                    ariaLabel="Status UMKM"
                  />
                </div>
                <div className="field">
                  <label>Upload Foto Produk (16:9)</label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const u = await compressPoster(f);
                        setForm((prev) => ({ ...prev, image_url: u }));
                        notify('Foto UMKM siap disimpan.', 'info');
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Gagal membaca foto.', 'error');
                      }
                    }}
                  />
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}><label>Deskripsi *</label><textarea rows={3} required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
              </div>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn neutral" onClick={() => setModalOpen(false)}>Batal</button>
              <button type="submit" className="btn" disabled={busy}>Simpan</button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
