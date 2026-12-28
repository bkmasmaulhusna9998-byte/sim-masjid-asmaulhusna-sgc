'use client';

import { FormEvent, useState } from 'react';

export default function SetupForm() {
  const [mosqueName, setMosqueName] = useState('BKM ASMAULHUSNA');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 12) {
      setError('Password Super Admin minimal 12 karakter.');
      return;
    }
    if (password !== confirmPass) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }
    setBusy(true);
    try {
      const r = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mosqueName, name, username, password }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Aktivasi awal gagal.');
      location.href = '/dashboard';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="loginbg">
      <form className="loginbox" onSubmit={submit}>
        <div className="loginlogo">م</div>
        <p className="eyebrow" style={{ marginTop: 18 }}>AKTIVASI AWAL — TANPA TERMINAL</p>
        <h1 className="h1">Buat Super Admin BKM</h1>
        <p className="muted">
          Database 18 tabel Turso sudah siap otomatis. Buat akun <strong>Super Admin</strong> pertama di sini. Setelah selesai, halaman ini otomatis terkunci permanen.
        </p>
        {error && <div className="alert error">{error}</div>}
        <div className="field">
          <label>NAMA MASJID / BKM</label>
          <input value={mosqueName} onChange={(e) => setMosqueName(e.target.value)} required />
        </div>
        <div className="field">
          <label>NAMA LENGKAP SUPER ADMIN *</label>
          <input placeholder="Contoh: Ketua / Pengurus Utama" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="field">
          <label>USERNAME LOGIN *</label>
          <input autoComplete="username" placeholder="Contoh: admin" value={username} onChange={(e) => setUsername(e.target.value)} required />
        </div>
        <div className="field">
          <label>PASSWORD (MIN. 12 KARAKTER) *</label>
          <input type="password" minLength={12} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <div className="field">
          <label>ULANGI PASSWORD *</label>
          <input type="password" minLength={12} autoComplete="new-password" value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} required />
        </div>
        <button type="submit" className="btn" style={{ width: '100%', marginTop: 12 }} disabled={busy}>
          {busy ? 'Mengaktifkan Sistem…' : 'Aktifkan & Masuk Dashboard'}
        </button>
      </form>
    </main>
  );
}
