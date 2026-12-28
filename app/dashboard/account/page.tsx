'use client';

import { FormEvent, useState } from 'react';
import { useToast } from '@/components/toast-provider';

export default function AccountPage() {
  const { notify } = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (newPassword.length < 12) return notify('Password baru minimal 12 karakter.', 'error');
    if (newPassword !== confirmPassword) return notify('Konfirmasi password baru tidak sama.', 'error');
    setBusy(true);
    const r = await fetch('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return notify(d.error || 'Gagal mengganti password.', 'error');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    notify('Password akun Anda berhasil diganti.', 'success');
  }

  return (
    <main className="content">
      <p className="eyebrow">KEAMANAN AKUN PRIBADI</p>
      <h1 className="h1">Ganti Password</h1>
      <p className="muted">Gunakan password kuat minimal 12 karakter (kombinasi huruf, angka, dan simbol).</p>

      <form className="card" style={{ maxWidth: 480, marginTop: 16 }} onSubmit={submit}>
        <div className="field">
          <label>Password Saat Ini *</label>
          <input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
        </div>
        <div className="field">
          <label>Password Baru (min. 12 karakter) *</label>
          <input type="password" minLength={12} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        </div>
        <div className="field">
          <label>Ulangi Password Baru *</label>
          <input type="password" minLength={12} required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
        </div>
        <button type="submit" className="btn" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan Password Baru'}</button>
      </form>
    </main>
  );
}
