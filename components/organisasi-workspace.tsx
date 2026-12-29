'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import CloudPortrait from '@/components/cloud-portrait';
import ModuleManager from '@/components/module-manager';
import RoundedSelect from '@/components/rounded-select';
import { useToast } from '@/components/toast-provider';
import { getModule } from '@/lib/modules';
import { canAccessUsers, hasModuleAction } from '@/lib/permissions';

type IrmaMember = {
  id: number;
  full_name: string;
  position: string;
  bidang: string;
  phone: string;
  instagram: string;
  photo_url: string;
  sort_order: number;
  status: 'active' | 'inactive';
};
type IrmaProgram = {
  id: number;
  title: string;
  schedule_label: string;
  category: string;
  description: string;
  status: 'planned' | 'ongoing' | 'completed' | 'cancelled';
  sort_order: number;
};
type BkmMember = {
  id: number;
  full_name: string;
  position: string;
  bidang: string;
  phone: string;
  email: string;
  photo_url: string;
  sort_order: number;
  is_public: number;
  status: 'active' | 'inactive';
};

function compressPortrait(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca foto.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar valid.'));
      img.onload = () => {
        const size = 420;
        const c = document.createElement('canvas');
        c.width = size; c.height = size;
        const ctx = c.getContext('2d');
        if (!ctx) return reject(new Error('Canvas tidak didukung.'));
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = Math.max(0, (img.height - minSide) * 0.25);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function OrganisasiWorkspace({ role }: { role: string }) {
  const { notify, askConfirm } = useToast();
  const [tab, setTab] = useState<'irma' | 'bkm' | 'aset' | 'arsip' | 'akun'>('irma');
  const [arsipSub, setArsipSub] = useState<'rapat' | 'dokumen'>('rapat');

  const [settings, setSettings] = useState<Record<string, unknown> | null>(null);
  const [irmaMembers, setIrmaMembers] = useState<IrmaMember[]>([]);
  const [irmaPrograms, setIrmaPrograms] = useState<IrmaProgram[]>([]);
  const [bkmMembers, setBkmMembers] = useState<BkmMember[]>([]);
  const [busy, setBusy] = useState(false);

  const [irmaMemModal, setIrmaMemModal] = useState(false);
  const [irmaMemForm, setIrmaMemForm] = useState({
    id: 0, full_name: '', position: '', bidang: '', phone: '', instagram: '', photo_url: '', sort_order: 1, status: 'active' as 'active' | 'inactive',
  });

  const [irmaProgModal, setIrmaProgModal] = useState(false);
  const [irmaProgForm, setIrmaProgForm] = useState({
    id: 0, title: '', schedule_label: '', category: 'Kegiatan Pemuda', description: '', status: 'ongoing' as IrmaProgram['status'], sort_order: 1,
  });

  const [bkmModal, setBkmModal] = useState(false);
  const [bkmForm, setBkmForm] = useState({
    id: 0, full_name: '', position: '', bidang: '', phone: '', email: '', photo_url: '', sort_order: 1, is_public: 1, status: 'active' as 'active' | 'inactive',
  });

  const assetsMod = getModule('assets')!;
  const meetingsMod = getModule('meetings')!;
  const docsMod = getModule('documents')!;

  async function loadOrg() {
    try {
      const [pubRes, irmaRes, bkmRes] = await Promise.all([
        fetch('/api/internal/publik', { cache: 'no-store' }),
        fetch('/api/internal/irma', { cache: 'no-store' }),
        fetch('/api/committee_members', { cache: 'no-store' }),
      ]);
      const [pub, irma, bkm] = await Promise.all([pubRes.json(), irmaRes.json(), bkmRes.json()]);
      if (pubRes.ok && pub.settings) setSettings(pub.settings as Record<string, unknown>);
      if (irmaRes.ok) {
        setIrmaMembers((irma.members ?? []) as IrmaMember[]);
        setIrmaPrograms((irma.programs ?? []) as IrmaProgram[]);
      }
      if (bkmRes.ok) setBkmMembers((bkm.data ?? []) as BkmMember[]);
    } catch {
      notify('Gagal memuat data organisasi.', 'error');
    }
  }

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get('tab');
    if (t === 'irma' || t === 'bkm' || t === 'aset' || t === 'arsip' || t === 'akun') setTab(t);
    void loadOrg();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveIrmaLinks(e: FormEvent) {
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
    if (!r.ok) return notify(d.error || 'Gagal menyimpan profil IRMA.', 'error');
    notify('Profil, Instagram & Grup WA IRMA disimpan!', 'success');
  }

  async function saveIrmaMember(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const isEdit = irmaMemForm.id > 0;
    const r = await fetch('/api/internal/irma', {
      method: isEdit ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'member', id: irmaMemForm.id, data: irmaMemForm }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return notify(d.error || 'Gagal menyimpan pengurus IRMA.', 'error');
    setIrmaMemModal(false);
    notify('Pengurus IRMA tersimpan dengan gaya awan!', 'success');
    await loadOrg();
  }

  async function saveIrmaProgram(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const isEdit = irmaProgForm.id > 0;
    const r = await fetch('/api/internal/irma', {
      method: isEdit ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'program', id: irmaProgForm.id, data: irmaProgForm }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return notify(d.error || 'Gagal menyimpan program IRMA.', 'error');
    setIrmaProgModal(false);
    notify('Program IRMA tersimpan.', 'success');
    await loadOrg();
  }

  async function saveBkmMember(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const isEdit = bkmForm.id > 0;
    const url = isEdit ? `/api/committee_members/${bkmForm.id}` : '/api/committee_members';
    const r = await fetch(url, {
      method: isEdit ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bkmForm),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return notify(d.error || 'Gagal menyimpan pengurus BKM.', 'error');
    setBkmModal(false);
    notify('Pengurus BKM tersimpan dengan gaya awan!', 'success');
    await loadOrg();
  }

  async function deleteIrma(kind: 'member' | 'program', id: number, label: string) {
    const ok = await askConfirm({ title: `Hapus ${label}?`, message: 'Data akan dihapus permanen.', confirmText: 'Hapus', danger: true });
    if (!ok) return;
    const r = await fetch(`/api/internal/irma?kind=${kind}&id=${id}`, { method: 'DELETE' });
    if (!r.ok) return notify('Gagal menghapus.', 'error');
    notify(`${label} dihapus.`, 'info');
    await loadOrg();
  }

  async function deleteBkm(id: number, label: string) {
    const ok = await askConfirm({ title: `Hapus ${label}?`, message: 'Pengurus ini akan dihapus dari susunan BKM.', confirmText: 'Hapus', danger: true });
    if (!ok) return;
    const r = await fetch(`/api/committee_members/${id}`, { method: 'DELETE' });
    if (!r.ok) return notify('Gagal menghapus (hanya Ketua/Super Admin).', 'error');
    notify(`${label} dihapus.`, 'info');
    await loadOrg();
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div className="content" style={{ paddingBottom: 0 }}>
        <div className="row" style={{ marginBottom: 14 }}>
          <div>
            <p className="eyebrow">MENU 5 • ORGANISASI, IRMA &amp; PENGURUS</p>
            <h1 className="h1">IRMA, Pengurus BKM, Aset &amp; Arsip</h1>
            <p className="muted">Kelola IRMA (Remaja Masjid), foto pengurus BKM &amp; IRMA bergaya Belakang Awan (tanpa kotak), inventaris, notulen, dan akun 4 peran.</p>
          </div>
        </div>

        <div className="chip-row" style={{ marginBottom: 4 }}>
          {[
            { id: 'irma', label: `✨ IRMA Remaja Masjid (${irmaMembers.length})` },
            { id: 'bkm', label: `👥 Pengurus BKM (${bkmMembers.length})` },
            { id: 'aset', label: '📦 Inventaris Barang' },
            { id: 'arsip', label: '📁 Notulen & Dokumen' },
            { id: 'akun', label: '⚙ Profil & Akun Pengurus' },
          ].map((t) => (
            <button key={t.id} type="button" className={`chip ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id as typeof tab)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'irma' && (
        <main className="content" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {settings && (
            <form className="card" onSubmit={saveIrmaLinks}>
              <h3 className="h3" style={{ marginBottom: 10 }}>Identitas &amp; Tautan Instagram / Grup WA IRMA</h3>
              <div className="form-grid">
                <div className="field">
                  <label>Nama Organisasi Remaja</label>
                  <input value={String(settings.irma_name || 'IRMA ASMAUL HUSNA')} onChange={(e) => setSettings({ ...settings, irma_name: e.target.value })} />
                </div>
                <div className="field">
                  <label>Tagline / Deskripsi Singkat IRMA</label>
                  <input value={String(settings.irma_tagline || '')} onChange={(e) => setSettings({ ...settings, irma_tagline: e.target.value })} />
                </div>
                <div className="field">
                  <label>Link Instagram IRMA</label>
                  <input type="url" placeholder="https://instagram.com/irma.asmaulhusna" value={String(settings.irma_instagram_url || '')} onChange={(e) => setSettings({ ...settings, irma_instagram_url: e.target.value })} />
                </div>
                <div className="field">
                  <label>Link Grup WhatsApp IRMA</label>
                  <input type="url" placeholder="https://chat.whatsapp.com/..." value={String(settings.irma_whatsapp_url || '')} onChange={(e) => setSettings({ ...settings, irma_whatsapp_url: e.target.value })} />
                </div>
              </div>
              <button type="submit" className="btn sm" disabled={busy}>Simpan Tautan IRMA</button>
            </form>
          )}

          <div className="card">
            <div className="row" style={{ marginBottom: 14 }}>
              <div>
                <h3 className="h3">Pengurus IRMA (Desain Gaya B — Belakang Awan)</h3>
                <p className="muted" style={{ fontSize: 12 }}>Upload foto kece tiap pengurus — otomatis tampil melayang dengan siluet awan zamrud &amp; emas tanpa kotak.</p>
              </div>
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  setIrmaMemForm({ id: 0, full_name: '', position: '', bidang: '', phone: '', instagram: '', photo_url: '', sort_order: irmaMembers.length + 1, status: 'active' });
                  setIrmaMemModal(true);
                }}
              >
                + Tambah Pengurus IRMA
              </button>
            </div>

            <div className="cloud-grid" style={{ marginBottom: 14 }}>
              {irmaMembers.map((m) => (
                <div key={m.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                  <CloudPortrait name={m.full_name} position={m.position} bidang={m.bidang} instagram={m.instagram} photoUrl={m.photo_url} variant="irma" />
                  <div className="actions">
                    <button type="button" className="btn secondary sm" onClick={() => { setIrmaMemForm({ ...m }); setIrmaMemModal(true); }}>Edit / Foto</button>
                    <button type="button" className="btn danger sm" onClick={() => deleteIrma('member', m.id, m.full_name)}>Hapus</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="row" style={{ marginBottom: 12 }}>
              <h3 className="h3">Program &amp; Kegiatan IRMA</h3>
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  setIrmaProgForm({ id: 0, title: '', schedule_label: '', category: 'Kegiatan Pemuda', description: '', status: 'ongoing', sort_order: irmaPrograms.length + 1 });
                  setIrmaProgModal(true);
                }}
              >
                + Tambah Program IRMA
              </button>
            </div>
            <div className="tablewrap">
              <table>
                <thead>
                  <tr><th>Judul Program</th><th>Jadwal / Kategori</th><th>Status</th><th>Aksi</th></tr>
                </thead>
                <tbody>
                  {irmaPrograms.map((p) => (
                    <tr key={p.id}>
                      <td><strong>{p.title}</strong><div className="muted" style={{ fontSize: 11.5 }}>{p.description}</div></td>
                      <td className="nowrap" style={{ fontSize: 12 }}>{p.schedule_label || p.category}</td>
                      <td><span className="pill approved">{p.status}</span></td>
                      <td className="nowrap">
                        <div className="actions">
                          <button type="button" className="btn secondary sm" onClick={() => { setIrmaProgForm({ ...p }); setIrmaProgModal(true); }}>Edit</button>
                          <button type="button" className="btn danger sm" onClick={() => deleteIrma('program', p.id, p.title)}>Hapus</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      )}

      {tab === 'bkm' && (
        <main className="content">
          <div className="card">
            <div className="row" style={{ marginBottom: 16 }}>
              <div>
                <h3 className="h3">Susunan Pengurus BKM (Desain Gaya B — Belakang Awan)</h3>
                <p className="muted" style={{ fontSize: 12 }}>Unggah foto pengurus untuk langsung tampil kece tanpa bingkai kotak di website Masjid Asmaul Husna.</p>
              </div>
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  setBkmForm({ id: 0, full_name: '', position: '', bidang: '', phone: '', email: '', photo_url: '', sort_order: bkmMembers.length + 1, is_public: 1, status: 'active' });
                  setBkmModal(true);
                }}
              >
                + Tambah Pengurus BKM
              </button>
            </div>

            <div className="cloud-grid">
              {bkmMembers.map((m) => (
                <div key={m.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                  <CloudPortrait name={m.full_name} position={m.position} bidang={m.bidang} photoUrl={m.photo_url} variant="bkm" />
                  <div className="actions">
                    <button
                      type="button"
                      className="btn secondary sm"
                      onClick={() => {
                        setBkmForm({
                          id: m.id,
                          full_name: m.full_name || '',
                          position: m.position || '',
                          bidang: m.bidang || '',
                          phone: m.phone || '',
                          email: m.email || '',
                          photo_url: m.photo_url || '',
                          sort_order: Number(m.sort_order ?? 1),
                          is_public: Number(m.is_public ?? 1),
                          status: (m.status || 'active') as 'active' | 'inactive',
                        });
                        setBkmModal(true);
                      }}
                    >
                      Edit / Foto
                    </button>
                    <button type="button" className="btn danger sm" onClick={() => deleteBkm(m.id, m.full_name)}>Hapus</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </main>
      )}

      {tab === 'aset' && (
        <ModuleManager
          key="assets"
          mod={assetsMod}
          perms={{
            canCreate: hasModuleAction(role, 'assets', 'create'),
            canUpdate: hasModuleAction(role, 'assets', 'update'),
            canDelete: hasModuleAction(role, 'assets', 'remove'),
            canApprove: false,
          }}
        />
      )}

      {tab === 'arsip' && (
        <div>
          <div className="content" style={{ paddingBottom: 0 }}>
            <div className="chip-row">
              <button type="button" className={`chip ${arsipSub === 'rapat' ? 'active' : ''}`} onClick={() => setArsipSub('rapat')}>📝 Notulen Rapat</button>
              <button type="button" className={`chip ${arsipSub === 'dokumen' ? 'active' : ''}`} onClick={() => setArsipSub('dokumen')}>📄 Arsip Dokumen Penting</button>
            </div>
          </div>
          {arsipSub === 'rapat' ? (
            <ModuleManager
              key="meetings"
              mod={meetingsMod}
              perms={{
                canCreate: hasModuleAction(role, 'meetings', 'create'),
                canUpdate: hasModuleAction(role, 'meetings', 'update'),
                canDelete: hasModuleAction(role, 'meetings', 'remove'),
                canApprove: false,
              }}
            />
          ) : (
            <ModuleManager
              key="documents"
              mod={docsMod}
              perms={{
                canCreate: hasModuleAction(role, 'documents', 'create'),
                canUpdate: hasModuleAction(role, 'documents', 'update'),
                canDelete: hasModuleAction(role, 'documents', 'remove'),
                canApprove: false,
              }}
            />
          )}
        </div>
      )}

      {tab === 'akun' && (
        <main className="content">
          <div className="grid-3">
            <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <span className="pill gold">Identitas</span>
                <h3 className="h3" style={{ marginTop: 8 }}>Profil Resmi Masjid</h3>
                <p className="muted" style={{ fontSize: 12.5 }}>Ubah nama masjid, alamat lengkap, nomor telepon, visi, dan misi yang tampil di website &amp; kop laporan.</p>
              </div>
              <Link href="/dashboard/profile" className="btn sm">Buka Profil Masjid →</Link>
            </div>

            {canAccessUsers(role) && (
              <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <span className="pill approved">4 Peran Ringkas</span>
                  <h3 className="h3" style={{ marginTop: 8 }}>Akun Pengurus BKM</h3>
                  <p className="muted" style={{ fontSize: 12.5 }}>Kelola akun login pengurus: <strong>Ketua BKM</strong>, <strong>Bendahara</strong>, <strong>Sekretaris</strong>, dan <strong>Operator / Media</strong>.</p>
                </div>
                <Link href="/dashboard/users" className="btn sm">Kelola Akun Pengurus →</Link>
              </div>
            )}

            <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <span className="pill blue">Keamanan</span>
                <h3 className="h3" style={{ marginTop: 8 }}>Ganti Password Saya</h3>
                <p className="muted" style={{ fontSize: 12.5 }}>Perbarui password akun Anda secara berkala (minimal 12 karakter, terenkripsi bcrypt).</p>
              </div>
              <Link href="/dashboard/account" className="btn secondary sm">Ganti Password →</Link>
            </div>
          </div>
        </main>
      )}

      {irmaMemModal && (
        <div className="modal-backdrop">
          <form className="modal-card" style={{ maxWidth: 560 }} onSubmit={saveIrmaMember}>
            <div className="modal-head">
              <h3 className="h3" style={{ color: '#fff' }}>{irmaMemForm.id ? 'Edit' : 'Tambah'} Pengurus IRMA</h3>
              <button type="button" className="drawer-close" onClick={() => setIrmaMemModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
                <CloudPortrait
                  name={irmaMemForm.full_name || 'Nama Pengurus IRMA'}
                  position={irmaMemForm.position || 'Jabatan IRMA'}
                  bidang={irmaMemForm.bidang}
                  instagram={irmaMemForm.instagram}
                  photoUrl={irmaMemForm.photo_url}
                  variant="irma"
                />
              </div>
              <div className="form-grid">
                <div className="field"><label>Nama Lengkap *</label><input required value={irmaMemForm.full_name} onChange={(e) => setIrmaMemForm({ ...irmaMemForm, full_name: e.target.value })} /></div>
                <div className="field"><label>Jabatan IRMA *</label><input required placeholder="Ketua / Sekretaris / Media" value={irmaMemForm.position} onChange={(e) => setIrmaMemForm({ ...irmaMemForm, position: e.target.value })} /></div>
                <div className="field"><label>Bidang / Divisi</label><input value={irmaMemForm.bidang} onChange={(e) => setIrmaMemForm({ ...irmaMemForm, bidang: e.target.value })} /></div>
                <div className="field"><label>Username IG (opsional)</label><input placeholder="tanpa @" value={irmaMemForm.instagram} onChange={(e) => setIrmaMemForm({ ...irmaMemForm, instagram: e.target.value })} /></div>
                <div className="field"><label>Urutan Tampil</label><input type="number" min={1} value={irmaMemForm.sort_order} onChange={(e) => setIrmaMemForm({ ...irmaMemForm, sort_order: Number(e.target.value || 1) })} /></div>
                <div className="field">
                  <label>Upload Foto Pengurus (Otomatis Siluet Awan)</label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const u = await compressPortrait(f);
                        setIrmaMemForm((prev) => ({ ...prev, photo_url: u }));
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Gagal membaca foto.', 'error');
                      }
                    }}
                  />
                </div>
              </div>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn neutral" onClick={() => setIrmaMemModal(false)}>Batal</button>
              <button type="submit" className="btn" disabled={busy}>Simpan Pengurus IRMA</button>
            </div>
          </form>
        </div>
      )}

      {irmaProgModal && (
        <div className="modal-backdrop">
          <form className="modal-card" style={{ maxWidth: 520 }} onSubmit={saveIrmaProgram}>
            <div className="modal-head">
              <h3 className="h3" style={{ color: '#fff' }}>{irmaProgForm.id ? 'Edit' : 'Tambah'} Program IRMA</h3>
              <button type="button" className="drawer-close" onClick={() => setIrmaProgModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="field"><label>Judul Program *</label><input required value={irmaProgForm.title} onChange={(e) => setIrmaProgForm({ ...irmaProgForm, title: e.target.value })} /></div>
                <div className="field"><label>Jadwal Singkat</label><input placeholder="Mis: Sabtu Malam" value={irmaProgForm.schedule_label} onChange={(e) => setIrmaProgForm({ ...irmaProgForm, schedule_label: e.target.value })} /></div>
                <div className="field"><label>Kategori</label><input value={irmaProgForm.category} onChange={(e) => setIrmaProgForm({ ...irmaProgForm, category: e.target.value })} /></div>
                <div className="field">
                  <label>Status</label>
                  <RoundedSelect
                    value={irmaProgForm.status}
                    onChange={(v) => setIrmaProgForm({ ...irmaProgForm, status: v as IrmaProgram['status'] })}
                    options={[
                      { value: 'ongoing', label: 'Berjalan' },
                      { value: 'planned', label: 'Direncanakan' },
                      { value: 'completed', label: 'Selesai' },
                    ]}
                    searchable={false}
                    ariaLabel="Status program IRMA"
                  />
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}><label>Deskripsi</label><textarea rows={3} value={irmaProgForm.description} onChange={(e) => setIrmaProgForm({ ...irmaProgForm, description: e.target.value })} /></div>
              </div>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn neutral" onClick={() => setIrmaProgModal(false)}>Batal</button>
              <button type="submit" className="btn" disabled={busy}>Simpan</button>
            </div>
          </form>
        </div>
      )}

      {bkmModal && (
        <div className="modal-backdrop">
          <form className="modal-card" style={{ maxWidth: 560 }} onSubmit={saveBkmMember}>
            <div className="modal-head">
              <h3 className="h3" style={{ color: '#fff' }}>{bkmForm.id ? 'Edit' : 'Tambah'} Pengurus BKM</h3>
              <button type="button" className="drawer-close" onClick={() => setBkmModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
                <CloudPortrait
                  name={bkmForm.full_name || 'Nama Pengurus BKM'}
                  position={bkmForm.position || 'Jabatan BKM'}
                  bidang={bkmForm.bidang}
                  photoUrl={bkmForm.photo_url}
                  variant="bkm"
                />
              </div>
              <div className="form-grid">
                <div className="field"><label>Nama Lengkap *</label><input required value={bkmForm.full_name} onChange={(e) => setBkmForm({ ...bkmForm, full_name: e.target.value })} /></div>
                <div className="field"><label>Jabatan BKM *</label><input required placeholder="Ketua / Bendahara / Sekretaris" value={bkmForm.position} onChange={(e) => setBkmForm({ ...bkmForm, position: e.target.value })} /></div>
                <div className="field"><label>Bidang</label><input value={bkmForm.bidang} onChange={(e) => setBkmForm({ ...bkmForm, bidang: e.target.value })} /></div>
                <div className="field"><label>No. HP (Internal)</label><input value={bkmForm.phone} onChange={(e) => setBkmForm({ ...bkmForm, phone: e.target.value })} /></div>
                <div className="field"><label>Urutan Tampil</label><input type="number" min={1} value={bkmForm.sort_order} onChange={(e) => setBkmForm({ ...bkmForm, sort_order: Number(e.target.value || 1) })} /></div>
                <div className="field">
                  <label>Upload Foto Pengurus (Otomatis Siluet Awan)</label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const u = await compressPortrait(f);
                        setBkmForm((prev) => ({ ...prev, photo_url: u }));
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Gagal membaca foto.', 'error');
                      }
                    }}
                  />
                </div>
                <label style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 700 }}>
                  <input type="checkbox" checked={bkmForm.is_public === 1} onChange={(e) => setBkmForm({ ...bkmForm, is_public: e.target.checked ? 1 : 0 })} />
                  <span>Tampilkan pada susunan pengurus di Website Warga</span>
                </label>
              </div>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn neutral" onClick={() => setBkmModal(false)}>Batal</button>
              <button type="submit" className="btn" disabled={busy}>Simpan Pengurus BKM</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
