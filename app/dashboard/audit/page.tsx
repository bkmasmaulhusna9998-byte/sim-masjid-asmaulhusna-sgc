'use client';

import { useEffect, useState } from 'react';
import RoundedSelect from '@/components/rounded-select';
import { formatDateTimeWib } from '@/lib/format';

type AuditRow = {
  id: number;
  user_name: string;
  user_role: string;
  action: string;
  resource: string;
  record_id: number | null;
  details: string;
  ip_address: string;
  created_at: string;
};

export default function AuditPage() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [actionFilter, setActionFilter] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const qs = actionFilter ? `?action=${encodeURIComponent(actionFilter)}` : '';
    fetch(`/api/audit${qs}`, { cache: 'no-store' })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || 'Gagal memuat log.');
        setRows((d.data ?? []) as AuditRow[]);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Error'));
  }, [actionFilter]);

  return (
    <main className="content">
      <div className="row" style={{ marginBottom: 14 }}>
        <div>
          <p className="eyebrow">KEAMANAN &amp; PENGAWASAN</p>
          <h1 className="h1">Audit Aktivitas</h1>
          <p className="muted">Rekam jejak login, pembuatan/perubahan data, persetujuan transaksi, ekspor laporan, dan backup.</p>
        </div>
        <div style={{ width: 200 }}>
          <RoundedSelect
            size="sm"
            value={actionFilter}
            onChange={setActionFilter}
            options={[
              { value: '', label: 'Semua Aksi' },
              { value: 'LOGIN', label: 'LOGIN' },
              { value: 'CREATE', label: 'CREATE' },
              { value: 'UPDATE', label: 'UPDATE' },
              { value: 'APPROVE', label: 'APPROVE' },
              { value: 'REJECT', label: 'REJECT' },
              { value: 'DELETE', label: 'DELETE' },
              { value: 'REPORT_EXPORT', label: 'REPORT_EXPORT' },
              { value: 'BACKUP_EXPORT', label: 'BACKUP_EXPORT' },
            ]}
            searchable={false}
            ariaLabel="Filter jenis aksi audit"
          />
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Waktu (WIB)</th>
              <th>Pengguna</th>
              <th>Aksi</th>
              <th>Modul</th>
              <th>ID</th>
              <th>Detail</th>
              <th>IP</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={7} className="muted" style={{ textAlign: 'center', padding: 24 }}>Belum ada catatan audit.</td></tr>
            ) : (
              rows.map((x) => (
                <tr key={x.id}>
                  <td className="nowrap">{formatDateTimeWib(x.created_at)}</td>
                  <td className="nowrap"><strong>{x.user_name || 'Sistem'}</strong></td>
                  <td><span className={`pill ${x.action === 'APPROVE' ? 'approved' : x.action === 'REJECT' || x.action === 'DELETE' ? 'rejected' : 'blue'}`}>{x.action}</span></td>
                  <td className="nowrap">{x.resource || '—'}</td>
                  <td>{x.record_id ?? '—'}</td>
                  <td style={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={x.details || ''}>
                    {x.details || '—'}
                  </td>
                  <td className="nowrap" style={{ fontFamily: 'monospace', fontSize: 11.5 }}>{x.ip_address}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
