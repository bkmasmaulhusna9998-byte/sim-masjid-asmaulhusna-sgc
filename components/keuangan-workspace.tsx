'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import ModuleManager from '@/components/module-manager';
import { useToast } from '@/components/toast-provider';
import { getModule } from '@/lib/modules';
import { canApproveTransactions, canEditPublicSettings, hasModuleAction } from '@/lib/permissions';

function compressQris(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file QRIS.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar valid.'));
      img.onload = () => {
        const size = 440;
        const c = document.createElement('canvas');
        c.width = size; c.height = size;
        const ctx = c.getContext('2d');
        if (!ctx) return reject(new Error('Canvas tidak didukung.'));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        const scale = Math.min(size / img.width, size / img.height);
        const w = img.width * scale, h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function KeuanganWorkspace({ role }: { role: string }) {
  const { notify } = useToast();
  const [tab, setTab] = useState<'kas' | 'akun' | 'qris' | 'sosial'>('kas');
  const [settings, setSettings] = useState<Record<string, unknown> | null>(null);
  const [busy, setBusy] = useState(false);

  const txMod = getModule('transactions')!;
  const accMod = getModule('financial_accounts')!;
  const socMod = getModule('social_assistance')!;
  const canEditCfg = canEditPublicSettings(role);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get('tab');
    if (t === 'kas' || t === 'akun' || t === 'qris' || t === 'sosial') setTab(t);
    fetch('/api/internal/publik', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) setSettings(d.settings as Record<string, unknown>);
      })
      .catch(() => {});
  }, []);

  async function saveQrisSettings(e: FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setBusy(true);
    try {
      const r = await fetch('/api/internal/publik', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'settings', data: settings }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Gagal menyimpan pengaturan kas & QRIS.');
      notify('Rekening, QRIS & pengaturan transparansi kas disimpan!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div className="content" style={{ paddingBottom: 0 }}>
        <div className="row" style={{ marginBottom: 14 }}>
          <div>
            <p className="eyebrow">MENU 3 • KEUANGAN &amp; SOSIAL</p>
            <h1 className="h1">Kas Masjid, QRIS &amp; Bantu Warga</h1>
            <p className="muted">Pencatatan kas masuk/keluar, persetujuan Ketua, rekening/QRIS infaq, dan penyaluran bantuan warga (khusus web — tidak dipost ke IG).</p>
          </div>
          <Link href="/dashboard/reports" className="btn gold sm">📊 Laporan Excel &amp; PDF A4</Link>
        </div>

        <div className="chip-row" style={{ marginBottom: 4 }}>
          {[
            { id: 'kas', label: '💰 Transaksi Kas Masjid' },
            { id: 'akun', label: '🏦 Kantong / Akun Kas' },
            { id: 'qris', label: '📲 Rekening, QRIS & Kontrol Web' },
            { id: 'sosial', label: '🤝 Bantu Warga (Santunan & Zakat)' },
          ].map((t) => (
            <button key={t.id} type="button" className={`chip ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id as typeof tab)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'kas' && (
        <ModuleManager
          key="transactions"
          mod={txMod}
          perms={{
            canCreate: hasModuleAction(role, 'transactions', 'create'),
            canUpdate: hasModuleAction(role, 'transactions', 'update'),
            canDelete: false,
            canApprove: canApproveTransactions(role),
          }}
        />
      )}

      {tab === 'akun' && (
        <ModuleManager
          key="financial_accounts"
          mod={accMod}
          perms={{
            canCreate: hasModuleAction(role, 'financial_accounts', 'create'),
            canUpdate: hasModuleAction(role, 'financial_accounts', 'update'),
            canDelete: hasModuleAction(role, 'financial_accounts', 'remove'),
            canApprove: false,
          }}
        />
      )}

      {tab === 'sosial' && (
        <ModuleManager
          key="social_assistance"
          mod={socMod}
          perms={{
            canCreate: hasModuleAction(role, 'social_assistance', 'create'),
            canUpdate: hasModuleAction(role, 'social_assistance', 'update'),
            canDelete: hasModuleAction(role, 'social_assistance', 'remove'),
            canApprove: false,
          }}
        />
      )}

      {tab === 'qris' && settings && (
        <main className="content">
          <form className="card" onSubmit={saveQrisSettings} style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 780 }}>
            <h3 className="h3">Rekening Infaq, QRIS &amp; Sakelar Transparansi Kas Website</h3>
            <label
              style={{
                display: 'flex',
                gap: 10,
                alignItems: 'flex-start',
                padding: 12,
                borderRadius: 14,
                background: Number(settings.show_kas_public ?? 1) === 1 ? '#EBF4EE' : '#F8F7F4',
                border: '1px solid #C5DACB',
                cursor: canEditCfg ? 'pointer' : 'default',
              }}
            >
              <input
                type="checkbox"
                disabled={!canEditCfg}
                checked={Number(settings.show_kas_public ?? 1) === 1}
                onChange={(e) => setSettings({ ...settings, show_kas_public: e.target.checked ? 1 : 0 })}
                style={{ marginTop: 3, width: 16, height: 16, accentColor: '#1C432A' }}
              />
              <div>
                <strong style={{ fontSize: 13 }}>Tampilkan Section Transparansi Kas di Website Warga</strong>
                <div className="muted" style={{ fontSize: 11.5 }}>
                  Hanya tampil di website (bagian bawah terpisah) dan tidak pernah diposting otomatis ke Instagram.
                </div>
              </div>
            </label>

            <div className="form-grid">
              <div className="field">
                <label>Nama Bank</label>
                <input disabled={!canEditCfg} value={String(settings.infaq_bank || '')} onChange={(e) => setSettings({ ...settings, infaq_bank: e.target.value })} />
              </div>
              <div className="field">
                <label>Nomor Rekening</label>
                <input disabled={!canEditCfg} value={String(settings.infaq_rekening || '')} onChange={(e) => setSettings({ ...settings, infaq_rekening: e.target.value })} />
              </div>
              <div className="field">
                <label>Atas Nama Rekening</label>
                <input disabled={!canEditCfg} value={String(settings.infaq_atas_nama || '')} onChange={(e) => setSettings({ ...settings, infaq_atas_nama: e.target.value })} />
              </div>
              <div className="field">
                <label>Upload Gambar QRIS Resmi</label>
                <input
                  type="file"
                  disabled={!canEditCfg}
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      const url = await compressQris(f);
                      setSettings((prev) => (prev ? { ...prev, qris_url: url } : prev));
                      notify('Gambar QRIS siap disimpan.', 'info');
                    } catch (err) {
                      notify(err instanceof Error ? err.message : 'Gagal membaca QRIS.', 'error');
                    }
                  }}
                />
              </div>
            </div>

            {Boolean(settings.qris_url) && (
              <div>
                <img
                  src={String(settings.qris_url)}
                  alt="Pratinjau QRIS"
                  style={{ width: 150, height: 150, objectFit: 'contain', borderRadius: 14, border: '1px solid #E3DAC8', padding: 6, background: '#fff' }}
                />
              </div>
            )}

            {canEditCfg && (
              <div>
                <button type="submit" className="btn" disabled={busy}>
                  {busy ? 'Menyimpan…' : 'Simpan Pengaturan Kas & QRIS'}
                </button>
              </div>
            )}
          </form>
        </main>
      )}
    </div>
  );
}
