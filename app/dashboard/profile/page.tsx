'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useToast } from '@/components/toast-provider';

const PROFILE_FIELDS = [
  { key: 'name', label: 'Nama Masjid / BKM', area: false },
  { key: 'phone', label: 'Telepon / WhatsApp', area: false },
  { key: 'email', label: 'Email Resmi', area: false },
  { key: 'village', label: 'Desa / Kelurahan', area: false },
  { key: 'district', label: 'Kecamatan', area: false },
  { key: 'regency', label: 'Kabupaten / Kota', area: false },
  { key: 'province', label: 'Provinsi', area: false },
  { key: 'address', label: 'Alamat Lengkap', area: true },
  { key: 'vision', label: 'Visi Masjid', area: true },
  { key: 'mission', label: 'Misi Masjid', area: true },
] as const;

export default function ProfilePage() {
  const { notify } = useToast();
  const [v, setV] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch('/api/profile', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setV((d.data ?? {}) as Record<string, string>))
      .catch(() => {});
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(v),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return notify(d.error || 'Gagal menyimpan profil.', 'error');
    notify('Profil masjid berhasil disimpan (dipakai di kop laporan PDF).', 'success');
  }

  return (
    <main className="content">
      <p className="eyebrow">IDENTITAS RESMI</p>
      <h1 className="h1">Profil Masjid</h1>
      <p className="muted">Nama dan alamat di sini otomatis ditampilkan pada kop Laporan Keuangan cetak A4.</p>
      <form className="card" style={{ marginTop: 16 }} onSubmit={save}>
        <div className="form-grid">
          {PROFILE_FIELDS.map((f) => (
            <div className="field" key={f.key} style={f.area ? { gridColumn: '1 / -1' } : undefined}>
              <label>{f.label}</label>
              {f.area ? (
                <textarea rows={3} value={v[f.key] ?? ''} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} />
              ) : (
                <input value={v[f.key] ?? ''} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} />
              )}
            </div>
          ))}
        </div>
        <button type="submit" className="btn" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan Profil Masjid'}</button>
      </form>
    </main>
  );
}
