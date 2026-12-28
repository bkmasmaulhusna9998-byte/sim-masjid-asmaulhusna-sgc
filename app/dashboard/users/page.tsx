'use client';

import { FormEvent, useEffect, useState } from 'react';
import RoundedSelect from '@/components/rounded-select';
import { useToast } from '@/components/toast-provider';
import { ASSIGNABLE_ROLES, ROLE_LABELS, type Role } from '@/lib/permissions';
import { formatDateTimeWib } from '@/lib/format';

type UserRow = {
  id: number;
  name: string;
  username: string;
  role: string;
  is_active: number;
  created_at: string;
};

const ROLE_OPTIONS = ASSIGNABLE_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }));

export default function UsersPage() {
  const { notify, askConfirm } = useToast();
  const [rows, setRows] = useState<UserRow[]>([]);
  const [form, setForm] = useState({ name: '', username: '', password: '', role: 'operator' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [editUser, setEditUser] = useState<UserRow | null>(null);
  const [editForm, setEditForm] = useState({ name: '', role: 'operator', password: '' });

  async function load() {
    setError('');
    const r = await fetch('/api/users', { cache: 'no-store' });
    const d = await r.json();
    if (r.ok) setRows((d.data ?? []) as UserRow[]);
    else setError(d.error || 'Gagal memuat pengguna.');
  }

  useEffect(() => {
    void load();
  }, []);

  async function submitCreate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return notify(d.error || 'Gagal membuat akun.', 'error');
    setForm({ name: '', username: '', password: '', role: 'operator' });
    notify('Akun pengguna baru berhasil dibuat.', 'success');
    await load();
  }

  async function toggleActive(u: UserRow) {
    const next = Number(u.is_active) === 1 ? 0 : 1;
    const ok = await askConfirm({
      title: next === 0 ? `Nonaktifkan ${u.name}?` : `Aktifkan kembali ${u.name}?`,
      message:
        next === 0
          ? 'Pengguna akan langsung kehilangan akses (sesi aktif ditolak otomatis) hingga diaktifkan kembali.'
          : 'Pengguna akan dapat login kembali ke sistem.',
      confirmText: next === 0 ? 'Nonaktifkan' : 'Aktifkan',
      danger: next === 0,
    });
    if (!ok) return;
    const r = await fetch(`/api/users/${u.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: next }),
    });
    const d = await r.json();
    if (!r.ok) return notify(d.error || 'Gagal mengubah status.', 'error');
    notify(next === 0 ? `Akun ${u.username} dinonaktifkan.` : `Akun ${u.username} diaktifkan.`, 'info');
    await load();
  }

  async function submitEdit(e: FormEvent) {
    e.preventDefault();
    if (!editUser) return;
    const payload: Record<string, string> = { name: editForm.name };
    if (editUser.role !== 'super_admin') payload.role = editForm.role;
    if (editForm.password.trim()) payload.password = editForm.password;
    setBusy(true);
    const r = await fetch(`/api/users/${editUser.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return notify(d.error || 'Gagal memperbarui akun.', 'error');
    setEditUser(null);
    notify('Akun pengguna diperbarui.', 'success');
    await load();
  }

  return (
    <main className="content">
      <p className="eyebrow">AKSES SISTEM &amp; RBAC</p>
      <h1 className="h1">Pengguna &amp; Hak Akses</h1>
      <p className="muted">Kelola akun Ketua, Wakil Ketua, Sekretaris, Bendahara, Koordinator, Operator, dan Pengawas.</p>
      {error && <div className="alert error">{error}</div>}

      <form className="card" style={{ marginTop: 16 }} onSubmit={submitCreate}>
        <h3 className="h3" style={{ marginBottom: 8 }}>Tambah Akun Pengurus Baru</h3>
        <div className="form-grid">
          <div className="field">
            <label>Nama Lengkap *</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="field">
            <label>Username *</label>
            <input required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
          </div>
          <div className="field">
            <label>Password (min. 12 karakter) *</label>
            <input type="password" minLength={12} required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <div className="field">
            <label>Jabatan Akses *</label>
            <RoundedSelect value={form.role} onChange={(v) => setForm({ ...form, role: v })} options={ROLE_OPTIONS} searchable={false} ariaLabel="Pilih role pengguna" />
          </div>
        </div>
        <button type="submit" className="btn" disabled={busy}>{busy ? 'Menyimpan…' : '+ Buat Akun'}</button>
      </form>

      <div className="tablewrap" style={{ marginTop: 18 }}>
        <table>
          <thead>
            <tr>
              <th>Nama</th>
              <th>Username</th>
              <th>Jabatan Akses</th>
              <th>Status</th>
              <th>Dibuat</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td><strong>{u.name}</strong></td>
                <td className="nowrap" style={{ fontFamily: 'monospace' }}>{u.username}</td>
                <td><span className="pill blue">{ROLE_LABELS[u.role as Role] ?? u.role}</span></td>
                <td>
                  <span className={`pill ${Number(u.is_active) === 1 ? 'active' : 'inactive'}`}>
                    {Number(u.is_active) === 1 ? 'Aktif' : 'Nonaktif'}
                  </span>
                </td>
                <td className="nowrap" style={{ fontSize: 11.5 }}>{formatDateTimeWib(u.created_at)}</td>
                <td className="nowrap">
                  <div className="actions">
                    <button
                      type="button"
                      className="btn secondary sm"
                      onClick={() => {
                        setEditUser(u);
                        setEditForm({ name: u.name, role: u.role === 'super_admin' ? 'ketua' : u.role, password: '' });
                      }}
                    >
                      Edit / Reset PW
                    </button>
                    {u.role !== 'super_admin' && (
                      <button
                        type="button"
                        className={`btn sm ${Number(u.is_active) === 1 ? 'danger' : ''}`}
                        onClick={() => toggleActive(u)}
                      >
                        {Number(u.is_active) === 1 ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editUser && (
        <div className="modal-backdrop">
          <form className="modal-card" style={{ maxWidth: 460 }} onSubmit={submitEdit}>
            <div className="modal-head">
              <h3 className="h3" style={{ color: '#fff' }}>Edit Akun: {editUser.username}</h3>
              <button type="button" className="drawer-close" onClick={() => setEditUser(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="field">
                <label>Nama Lengkap</label>
                <input required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
              </div>
              {editUser.role !== 'super_admin' && (
                <div className="field">
                  <label>Jabatan Akses</label>
                  <RoundedSelect value={editForm.role} onChange={(v) => setEditForm({ ...editForm, role: v })} options={ROLE_OPTIONS} searchable={false} ariaLabel="Ubah role" />
                </div>
              )}
              <div className="field">
                <label>Reset Password Baru (Opsional, min. 12 karakter)</label>
                <input type="password" minLength={12} placeholder="Kosongkan jika password tetap" value={editForm.password} onChange={(e) => setEditForm({ ...editForm, password: e.target.value })} />
              </div>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn neutral" onClick={() => setEditUser(null)}>Batal</button>
              <button type="submit" className="btn" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
