'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';

export default function LoginForm() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Login gagal');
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
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <img
            src="/logo-bkm.png"
            alt="Logo BKM Asmaul Husna"
            style={{ width: 60, height: 60, borderRadius: 18, objectFit: 'cover', border: '2px solid #C3AB74' }}
          />
          <Link href="/" className="btn neutral sm">← Portal Warga</Link>
        </div>
        <p className="eyebrow" style={{ marginTop: 18 }}>PANEL INTERNAL BKM</p>
        <h1 className="h1">MASJID ASMAUL HUSNA</h1>
        <p className="muted">Masuk menggunakan akun pengurus BKM yang terdaftar.</p>
        {error && <div className="alert error">{error}</div>}
        <div className="field">
          <label>USERNAME</label>
          <input autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
        </div>
        <div className="field">
          <label>PASSWORD</label>
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <button type="submit" className="btn" style={{ width: '100%', marginTop: 12 }} disabled={busy}>
          {busy ? 'Memeriksa…' : 'Masuk Panel Internal BKM'}
        </button>
        <p className="muted" style={{ fontSize: 11, marginTop: 18 }}>
          Dilindungi JWT HttpOnly Cookie, bcrypt, RBAC 8 peran, dan audit aktivitas.
        </p>
      </form>
    </main>
  );
}
