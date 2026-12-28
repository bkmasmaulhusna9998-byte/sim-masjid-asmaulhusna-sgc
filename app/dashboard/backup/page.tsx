'use client';

import { useEffect, useState } from 'react';
import { useToast } from '@/components/toast-provider';
import { formatDateTimeWib } from '@/lib/format';

type BackupLog = {
  id: number;
  exported_by_name: string;
  format: string;
  table_count: number;
  row_count: number;
  notes: string;
  created_at: string;
};

export default function BackupPage() {
  const { notify } = useToast();
  const [logs, setLogs] = useState<BackupLog[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setError('');
    const r = await fetch('/api/backup', { cache: 'no-store' });
    const d = await r.json();
    if (!r.ok) return setError(d.error || 'Gagal memuat halaman backup.');
    setLogs((d.logs ?? []) as BackupLog[]);
    setCounts((d.counts ?? {}) as Record<string, number>);
  }

  useEffect(() => {
    void load();
  }, []);

  async function downloadBackup(format: 'json' | 'sql') {
    setBusy(true);
    try {
      const r = await fetch(`/api/backup?format=${format}`);
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        throw new Error(d.error || 'Gagal mengunduh backup.');
      }
      const blob = await r.blob();
      const cd = r.headers.get('content-disposition') || '';
      const m = cd.match(/filename="([^"]+)"/);
      const filename = m ? m[1] : `bkm-backup.${format}`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify(`Backup ${format.toUpperCase()} berhasil diunduh.`, 'success');
      await load();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Error backup', 'error');
    } finally {
      setBusy(false);
    }
  }

  const totalRows = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <main className="content">
      <div className="row" style={{ marginBottom: 14 }}>
        <div>
          <p className="eyebrow">ARSIP &amp; PEMULIHAN</p>
          <h1 className="h1">Backup Database BKM</h1>
          <p className="muted">Unduh salinan cadangan data masjid kapan saja (password hash pengguna otomatis diredaksi demi keamanan).</p>
        </div>
        <div className="actions">
          <button type="button" className="btn" disabled={busy} onClick={() => downloadBackup('json')}>
            ⬇ Unduh Backup JSON
          </button>
          <button type="button" className="btn gold" disabled={busy} onClick={() => downloadBackup('sql')}>
            ⬇ Unduh Backup SQL
          </button>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="row" style={{ marginBottom: 10 }}>
          <h3 className="h3">Ringkasan Isi Database Turso</h3>
          <span className="pill approved">Total {totalRows} baris pada {Object.keys(counts).length} tabel</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 8 }}>
          {Object.entries(counts).map(([tbl, cnt]) => (
            <div key={tbl} style={{ padding: '9px 12px', borderRadius: 12, background: '#f7faf8', border: '1px solid var(--line)', display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
              <span style={{ fontFamily: 'monospace' }}>{tbl}</span>
              <strong>{cnt}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Waktu (WIB)</th>
              <th>Diekspor Oleh</th>
              <th>Format</th>
              <th>Tabel</th>
              <th>Baris</th>
              <th>Catatan</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr><td colSpan={6} className="muted" style={{ textAlign: 'center', padding: 24 }}>Belum ada riwayat backup.</td></tr>
            ) : (
              logs.map((b) => (
                <tr key={b.id}>
                  <td className="nowrap">{formatDateTimeWib(b.created_at)}</td>
                  <td><strong>{b.exported_by_name || '—'}</strong></td>
                  <td><span className="pill gold">{b.format.toUpperCase()}</span></td>
                  <td>{b.table_count}</td>
                  <td>{b.row_count}</td>
                  <td className="muted">{b.notes || '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
