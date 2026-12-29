'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useToast } from '@/components/toast-provider';

export default function ApprovalActions({ id, description = 'Transaksi kas' }: { id: number; description?: string }) {
  const router = useRouter();
  const { notify, askConfirm } = useToast();
  const [busy, setBusy] = useState(false);

  async function decide(status: 'approved' | 'rejected') {
    const ok = await askConfirm({
      title: status === 'approved' ? 'Setujui Transaksi?' : 'Tolak Transaksi?',
      message:
        status === 'approved'
          ? `Transaksi "${description}" akan disetujui dan masuk ke saldo kas terverifikasi.`
          : `Transaksi "${description}" akan ditolak ("Perlu koreksi data / bukti"). Untuk alasan khusus, buka menu Transaksi Keuangan.`,
      confirmText: status === 'approved' ? 'Ya, Setujui' : 'Tolak',
      danger: status === 'rejected',
    });
    if (!ok) return;
    setBusy(true);
    const r = await fetch(`/api/transactions/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        status === 'approved'
          ? { status: 'approved' }
          : { status: 'rejected', rejection_reason: 'Perlu koreksi data / bukti' }
      ),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) {
      notify(d.error || 'Gagal memproses transaksi.', 'error');
      return;
    }
    notify(status === 'approved' ? 'Transaksi disetujui.' : 'Transaksi ditolak.', status === 'approved' ? 'success' : 'info');
    router.refresh();
  }

  return (
    <div className="actions">
      <button type="button" className="btn sm" disabled={busy} onClick={() => decide('approved')}>Setujui</button>
      <button type="button" className="btn danger sm" disabled={busy} onClick={() => decide('rejected')}>Tolak</button>
    </div>
  );
}
