'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import RoundedSelect from '@/components/rounded-select';
import { useToast } from '@/components/toast-provider';
import { formatRupiah, formatTanggal, getTodayWib, isSafeHttpUrl, labelOf } from '@/lib/format';
import type { FieldDef, ModuleDef } from '@/lib/modules';

type Row = Record<string, unknown> & { id: number };
type AccountOption = { id: number; name: string; account_type: string; is_active: number };
type Perms = { canCreate: boolean; canUpdate: boolean; canDelete: boolean; canApprove: boolean };

function renderFieldInput(field: FieldDef, val: string, setVal: (v: string) => void, accounts: AccountOption[]) {
  if (field.type === 'textarea') {
    return <textarea rows={2} required={field.required} placeholder={field.placeholder} value={val} onChange={(e) => setVal(e.target.value)} />;
  }
  if (field.type === 'select') {
    return <RoundedSelect value={val} onChange={setVal} options={field.options ?? []} placeholder={`Pilih ${field.label.toLowerCase()}...`} searchable={false} ariaLabel={field.label} />;
  }
  if (field.type === 'account') {
    return (
      <RoundedSelect
        value={val}
        onChange={setVal}
        options={accounts
          .filter((a) => Number(a.is_active) === 1 || String(a.id) === val)
          .map((a) => ({ value: String(a.id), label: `${a.name} (${labelOf(a.account_type)})` }))}
        placeholder="Pilih akun kas..."
        ariaLabel={field.label}
      />
    );
  }
  if (field.type === 'currency' || field.type === 'number') {
    return <input type="number" min={0} step={field.type === 'currency' ? '100' : '1'} required={field.required} placeholder={field.placeholder ?? '0'} value={val} onChange={(e) => setVal(e.target.value)} />;
  }
  return <input type={field.type === 'date' ? 'date' : field.type === 'email' ? 'email' : field.type === 'url' ? 'url' : 'text'} required={field.required} placeholder={field.placeholder} value={val} onChange={(e) => setVal(e.target.value)} />;
}

function defaultFormValues(mod: ModuleDef): Record<string, string> {
  const out: Record<string, string> = {};
  const today = getTodayWib();
  for (const f of mod.fields) {
    if (f.hideInCreate) continue;
    if (f.key === 'transaction_date' || f.key === 'activity_date' || f.key === 'meeting_date') out[f.key] = today;
    else if (f.key === 'account_id' || f.key === 'is_active' || f.key === 'quantity') out[f.key] = '1';
    else if (f.key === 'status' && f.options?.length) out[f.key] = f.options[0].value;
    else if (f.key === 'account_type') out[f.key] = 'cash';
    else if (f.key === 'payment_method') out[f.key] = 'Tunai';
    else if (f.key === 'condition') out[f.key] = 'Baik';
    else if (f.key === 'visibility') out[f.key] = 'internal';
    else out[f.key] = '';
  }
  return out;
}

export default function ModuleManager({ mod, perms }: { mod: ModuleDef; perms: Perms }) {
  const { notify, askConfirm } = useToast();
  const [rows, setRows] = useState<Row[]>([]);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [createVals, setCreateVals] = useState<Record<string, string>>(() => defaultFormValues(mod));
  const [showCreate, setShowCreate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [editRow, setEditRow] = useState<Row | null>(null);
  const [editVals, setEditVals] = useState<Record<string, string>>({});
  const [rejectRow, setRejectRow] = useState<Row | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const createFields = useMemo(() => mod.fields.filter((f) => !f.hideInCreate), [mod.fields]);
  const editFields = useMemo(() => mod.fields.filter((f) => !f.hideInEdit), [mod.fields]);
  const tableFields = useMemo(() => mod.fields.filter((f) => !f.hideInTable), [mod.fields]);
  const hasStatusCol = useMemo(() => mod.fields.some((f) => f.key === 'status'), [mod.fields]);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [res, accRes] = await Promise.all([
        fetch(`/api/${mod.key}`, { cache: 'no-store' }),
        mod.key === 'transactions' ? fetch('/api/financial_accounts', { cache: 'no-store' }) : Promise.resolve(null),
      ]);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat data.');
      setRows((data.data ?? []) as Row[]);
      if (accRes && accRes.ok) {
        const accData = await accRes.json();
        setAccounts((accData.data ?? []) as AccountOption[]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setCreateVals(defaultFormValues(mod));
    setSearch('');
    setStatusFilter('ALL');
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mod.key]);

  function buildPayload(fieldList: readonly FieldDef[], source: Record<string, string>) {
    const payload: Record<string, string | number | null> = {};
    for (const f of fieldList) {
      const raw = source[f.key] ?? '';
      if (f.type === 'currency' || f.type === 'number' || f.type === 'account' || f.key === 'is_active') {
        payload[f.key] = raw === '' ? null : Number(raw);
      } else {
        payload[f.key] = raw;
      }
    }
    return payload;
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/${mod.key}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload(createFields, createVals)),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Gagal menyimpan.');
      setCreateVals(defaultFormValues(mod));
      setShowCreate(false);
      notify('Data berhasil disimpan.', 'success');
      await load();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Terjadi kesalahan.', 'error');
    } finally {
      setBusy(false);
    }
  }

  function openEdit(row: Row) {
    const init: Record<string, string> = {};
    for (const f of editFields) init[f.key] = row[f.key] === null || row[f.key] === undefined ? '' : String(row[f.key]);
    setEditVals(init);
    setEditRow(row);
  }

  async function handleUpdate(e: FormEvent) {
    e.preventDefault();
    if (!editRow) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/${mod.key}/${editRow.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload(editFields, editVals)),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Gagal memperbarui data.');
      setEditRow(null);
      notify('Perubahan berhasil disimpan.', 'success');
      await load();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Terjadi kesalahan.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleApprove(row: Row) {
    const ok = await askConfirm({
      title: 'Setujui Transaksi?',
      message: `Nominal ${formatRupiah(row.amount)} untuk "${String(row.description ?? '')}" akan disetujui dan dihitung dalam saldo kas.`,
      confirmText: 'Ya, Setujui',
    });
    if (!ok) return;
    const res = await fetch(`/api/transactions/${row.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'approved' }),
    });
    const d = await res.json();
    if (!res.ok) return notify(d.error || 'Gagal menyetujui.', 'error');
    notify('Transaksi disetujui.', 'success');
    await load();
  }

  async function handleRejectSubmit(e: FormEvent) {
    e.preventDefault();
    if (!rejectRow || !rejectReason.trim()) return notify('Isi alasan penolakan.', 'error');
    setBusy(true);
    const res = await fetch(`/api/transactions/${rejectRow.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'rejected', rejection_reason: rejectReason.trim() }),
    });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) return notify(d.error || 'Gagal menolak transaksi.', 'error');
    setRejectRow(null);
    setRejectReason('');
    notify('Transaksi ditolak.', 'info');
    await load();
  }

  async function handleDelete(row: Row) {
    const ok = await askConfirm({
      title: 'Hapus Data Ini?',
      message: `Data #${row.id} pada modul ${mod.title} akan dihapus permanen dan dicatat di Audit Aktivitas.`,
      confirmText: 'Hapus Permanen',
      danger: true,
    });
    if (!ok) return;
    const res = await fetch(`/api/${mod.key}/${row.id}`, { method: 'DELETE' });
    const d = await res.json();
    if (!res.ok) return notify(d.error || 'Gagal menghapus.', 'error');
    notify('Data berhasil dihapus.', 'info');
    await load();
  }

  const statusOptions = useMemo(() => {
    const field = mod.fields.find((f) => f.key === 'status');
    return [{ value: 'ALL', label: 'Semua Status' }, ...(field?.options ?? [])];
  }, [mod.fields]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== 'ALL' && hasStatusCol && String(r.status ?? '') !== statusFilter) return false;
      if (!q) return true;
      return Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(q));
    });
  }, [rows, search, statusFilter, hasStatusCol]);

  const txSummary = useMemo(() => {
    if (mod.key !== 'transactions') return null;
    let inc = 0, exp = 0, pend = 0;
    for (const r of filteredRows) {
      const amt = Number(r.amount ?? 0);
      if (r.status === 'approved') {
        if (r.type === 'income') inc += amt;
        else exp += amt;
      } else if (r.status === 'pending') pend += 1;
    }
    return { inc, exp, pend, net: inc - exp };
  }, [filteredRows, mod.key]);

  function renderCell(row: Row, field: FieldDef) {
    const raw = row[field.key];
    if (field.type === 'currency') return <span style={{ fontWeight: 700 }}>{formatRupiah(raw)}</span>;
    if (field.type === 'date') return <span className="nowrap">{formatTanggal(raw)}</span>;
    if (field.key === 'account_id') return <span>{String(row.account_name ?? accounts.find((a) => a.id === Number(raw))?.name ?? `#${String(raw ?? 1)}`)}</span>;
    if (field.key === 'is_active') return <span className={`pill ${Number(raw) === 1 ? 'active' : 'inactive'}`}>{Number(raw) === 1 ? 'Aktif' : 'Nonaktif'}</span>;
    if (field.key === 'status') return <span className={`pill ${String(raw ?? '')}`}>{labelOf(raw)}</span>;
    if (field.key === 'type') return <span className={`pill ${raw === 'income' ? 'approved' : 'rejected'}`}>{raw === 'income' ? 'Pemasukan' : 'Pengeluaran'}</span>;
    if (field.key === 'account_type' || field.key === 'visibility') return <span className="pill blue">{labelOf(raw)}</span>;
    if (field.type === 'url') {
      if (!raw) return <span className="muted">—</span>;
      return isSafeHttpUrl(raw)
        ? <a href={String(raw)} target="_blank" rel="noopener noreferrer" className="btn secondary sm">Buka Link ↗</a>
        : <span className="pill rejected">URL tidak valid</span>;
    }
    const text = String(raw ?? '').trim();
    return text ? <span style={{ maxWidth: 230, display: 'inline-block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={text}>{text}</span> : <span className="muted">—</span>;
  }

  return (
    <main className="content">
      <div className="row" style={{ marginBottom: 14 }}>
        <div>
          <p className="eyebrow">{mod.group}</p>
          <h1 className="h1">{mod.title}</h1>
          <p className="muted">{mod.description}</p>
        </div>
        <div className="actions">
          {mod.key === 'transactions' && <Link href="/dashboard/reports" className="btn gold">Laporan PDF / Excel →</Link>}
          {perms.canCreate && (
            <button type="button" className="btn" onClick={() => setShowCreate((v) => !v)}>
              {showCreate ? 'Tutup Form' : '+ Tambah Data'}
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}

      {txSummary && (
        <div className="grid-4">
          <div className="card"><span className="muted">Pemasukan (Disetujui)</span><div className="metric-sm" style={{ color: 'var(--green)' }}>{formatRupiah(txSummary.inc)}</div></div>
          <div className="card"><span className="muted">Pengeluaran (Disetujui)</span><div className="metric-sm" style={{ color: 'var(--danger)' }}>{formatRupiah(txSummary.exp)}</div></div>
          <div className="card"><span className="muted">Selisih Bersih</span><div className="metric-sm">{formatRupiah(txSummary.net)}</div></div>
          <div className="card"><span className="muted">Menunggu Persetujuan</span><div className="metric-sm" style={{ color: 'var(--amber)' }}>{txSummary.pend} transaksi</div></div>
        </div>
      )}

      {showCreate && perms.canCreate && (
        <div className="card" style={{ marginBottom: 18, borderColor: '#c99d36' }}>
          <h3 className="h3" style={{ marginBottom: 10 }}>Tambah Data — {mod.title}</h3>
          <form onSubmit={handleCreate}>
            <div className="form-grid">
              {createFields.map((f) => (
                <div className="field" key={f.key}>
                  <label>{f.label}{f.required && <span style={{ color: 'var(--danger)' }}> *</span>}</label>
                  {renderFieldInput(f, createVals[f.key] ?? '', (v) => setCreateVals((prev) => ({ ...prev, [f.key]: v })), accounts)}
                </div>
              ))}
            </div>
            {mod.key === 'transactions' && (
              <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>* Transaksi baru otomatis berstatus <strong>Menunggu</strong> hingga disetujui Ketua / Super Admin.</p>
            )}
            <div className="actions" style={{ marginTop: 14 }}>
              <button type="submit" className="btn" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan Data'}</button>
              <button type="button" className="btn neutral" onClick={() => setShowCreate(false)}>Batal</button>
            </div>
          </form>
        </div>
      )}

      <div className="card" style={{ marginBottom: 14, padding: 14 }}>
        <div className="row">
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', flex: 1 }}>
            <input type="text" className="input" placeholder={`Cari di ${mod.title.toLowerCase()}...`} value={search} onChange={(e) => setSearch(e.target.value)} style={{ maxWidth: 280 }} />
            {hasStatusCol && (
              <div style={{ width: 170 }}>
                <RoundedSelect size="sm" value={statusFilter} onChange={setStatusFilter} options={statusOptions} searchable={false} ariaLabel="Filter status" />
              </div>
            )}
          </div>
          <span className="muted" style={{ fontSize: 12, fontWeight: 600 }}>
            {loading ? 'Memuat…' : `${filteredRows.length} data ditampilkan`}
          </span>
        </div>
      </div>

      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th style={{ width: 52 }}>ID</th>
              {tableFields.map((f) => <th key={f.key} className={f.type === 'currency' ? 'num' : undefined}>{f.label}</th>)}
              {mod.key === 'transactions' && <><th>Pencatat</th><th>Penyetuju</th></>}
              <th className="nowrap">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {!loading && filteredRows.length === 0 && (
              <tr>
                <td colSpan={tableFields.length + (mod.key === 'transactions' ? 4 : 2)} className="muted" style={{ textAlign: 'center', padding: 28 }}>
                  Belum ada data.
                </td>
              </tr>
            )}
            {filteredRows.map((row) => {
              const isTx = mod.key === 'transactions';
              const isPendingTx = isTx && row.status === 'pending';
              const canEditRow = isTx ? (perms.canUpdate && isPendingTx) : perms.canUpdate;
              return (
                <tr key={row.id}>
                  <td className="muted nowrap">#{row.id}</td>
                  {tableFields.map((f) => <td key={f.key} className={f.type === 'currency' ? 'num' : undefined}>{renderCell(row, f)}</td>)}
                  {isTx && <>
                    <td className="nowrap" style={{ fontSize: 11.5 }}>{String(row.created_by_name ?? '—')}</td>
                    <td className="nowrap" style={{ fontSize: 11.5 }}>{String(row.approved_by_name ?? '—')}</td>
                  </>}
                  <td className="nowrap">
                    <div className="actions">
                      {isPendingTx && perms.canApprove && (
                        <>
                          <button type="button" className="btn sm" onClick={() => handleApprove(row)}>Setujui</button>
                          <button type="button" className="btn danger sm" onClick={() => { setRejectRow(row); setRejectReason(''); }}>Tolak</button>
                        </>
                      )}
                      {canEditRow && <button type="button" className="btn secondary sm" onClick={() => openEdit(row)}>Edit</button>}
                      {!isTx && perms.canDelete && <button type="button" className="btn danger sm" onClick={() => handleDelete(row)}>Hapus</button>}
                      {isTx && !isPendingTx && <span className="muted" style={{ fontSize: 11 }}>Terkunci</span>}
                      {!canEditRow && !(!isTx && perms.canDelete) && !(isPendingTx && perms.canApprove) && !isTx && <span className="muted" style={{ fontSize: 11 }}>Read-only</span>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editRow && (
        <div className="modal-backdrop no-print">
          <form className="modal-card" onSubmit={handleUpdate}>
            <div className="modal-head">
              <h3 className="h3" style={{ color: '#fff' }}>Edit {mod.title} (#{editRow.id})</h3>
              <button type="button" className="drawer-close" onClick={() => setEditRow(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                {editFields.map((f) => (
                  <div className="field" key={f.key}>
                    <label>{f.label}{f.required && <span style={{ color: 'var(--danger)' }}> *</span>}</label>
                    {renderFieldInput(f, editVals[f.key] ?? '', (v) => setEditVals((prev) => ({ ...prev, [f.key]: v })), accounts)}
                  </div>
                ))}
              </div>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn neutral" onClick={() => setEditRow(null)}>Batal</button>
              <button type="submit" className="btn" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan Perubahan'}</button>
            </div>
          </form>
        </div>
      )}

      {rejectRow && (
        <div className="modal-backdrop no-print">
          <form className="modal-card" style={{ maxWidth: 440 }} onSubmit={handleRejectSubmit}>
            <div className="modal-head">
              <h3 className="h3" style={{ color: '#fff' }}>Tolak Transaksi #{rejectRow.id}</h3>
              <button type="button" className="drawer-close" onClick={() => setRejectRow(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p className="muted" style={{ marginBottom: 10 }}>
                {String(rejectRow.description ?? '')} — <strong>{formatRupiah(rejectRow.amount)}</strong>
              </p>
              <div className="field">
                <label>Alasan Penolakan *</label>
                <textarea rows={3} required placeholder="Contoh: Nominal tidak sesuai nota..." value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
              </div>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn neutral" onClick={() => setRejectRow(null)}>Batal</button>
              <button type="submit" className="btn danger" disabled={busy}>{busy ? 'Memproses…' : 'Tolak Transaksi'}</button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
