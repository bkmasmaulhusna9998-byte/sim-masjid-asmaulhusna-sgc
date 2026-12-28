'use client';

import { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import RoundedSelect from '@/components/rounded-select';
import { useToast } from '@/components/toast-provider';
import { formatRupiah, formatTanggal, getCurrentMonthWib, getTodayWib, labelOf } from '@/lib/format';

type AccountBal = {
  id: number;
  name: string;
  account_type: string;
  bank_name: string;
  account_number: string;
  opening_balance: number;
  total_in: number;
  total_out: number;
  balance: number;
};

type ReportRow = {
  id: number;
  transaction_date: string;
  account_name: string;
  type: string;
  category: string;
  description: string;
  payment_method: string;
  reference_no: string;
  status: string;
  amount: number;
  running_balance: number | null;
  created_by_name: string;
  approved_by_name: string;
};

type ReportData = {
  profile: Record<string, string> | null;
  accounts: AccountBal[];
  rows: ReportRow[];
  categories: { category: string; type: string; count: number; total: number }[];
  summary: {
    opening_balance: number;
    total_income: number;
    total_expense: number;
    closing_balance: number;
    count: number;
  };
};

function monthRange(ym: string): { from: string; to: string } {
  const m = ym.match(/^(\d{4})-(\d{2})$/);
  if (!m) return { from: '', to: '' };
  const year = Number(m[1]);
  const month = Number(m[2]);
  const lastDay = new Date(year, month, 0).getDate();
  return {
    from: `${year}-${String(month).padStart(2, '0')}-01`,
    to: `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
  };
}

export default function ReportsPage() {
  const { notify } = useToast();
  const initialRange = monthRange(getCurrentMonthWib());

  const [from, setFrom] = useState(initialRange.from);
  const [to, setTo] = useState(initialRange.to);
  const [accountId, setAccountId] = useState('ALL');
  const [status, setStatus] = useState('approved');
  const [type, setType] = useState('ALL');
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load(logExport = false) {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (from) qs.set('from', from);
      if (to) qs.set('to', to);
      if (accountId !== 'ALL') qs.set('account_id', accountId);
      if (status !== 'ALL') qs.set('status', status);
      if (type !== 'ALL') qs.set('type', type);
      if (logExport) qs.set('log_export', '1');
      const r = await fetch(`/api/reports?${qs.toString()}`, { cache: 'no-store' });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Gagal memuat laporan.');
      setReport(d as ReportData);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Terjadi kesalahan.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, to, accountId, status, type]);

  function exportExcel() {
    if (!report) return;
    const wb = XLSX.utils.book_new();

    const s1 = report.rows.map((r, i) => ({
      No: i + 1,
      Tanggal: r.transaction_date,
      Akun_Kas: r.account_name || 'Kas Utama',
      Jenis: r.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
      Kategori: r.category,
      Keterangan: r.description,
      Metode: r.payment_method || '-',
      No_Bukti: r.reference_no || '-',
      Status: labelOf(r.status),
      Pemasukan_Rp: r.type === 'income' ? r.amount : 0,
      Pengeluaran_Rp: r.type === 'expense' ? r.amount : 0,
      Saldo_Berjalan_Rp: r.running_balance ?? '',
      Pencatat: r.created_by_name || '-',
      Penyetuju: r.approved_by_name || '-',
    }));
    s1.push({
      No: '' as unknown as number,
      Tanggal: '',
      Akun_Kas: '',
      Jenis: '',
      Kategori: '',
      Keterangan: 'TOTAL PERIODE',
      Metode: '',
      No_Bukti: '',
      Status: `${report.summary.count} transaksi`,
      Pemasukan_Rp: report.summary.total_income,
      Pengeluaran_Rp: report.summary.total_expense,
      Saldo_Berjalan_Rp: report.summary.closing_balance,
      Pencatat: '',
      Penyetuju: '',
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(s1), 'Buku_Kas');

    const s2 = report.categories.map((c, i) => ({
      No: i + 1,
      Jenis: c.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
      Kategori: c.category,
      Jumlah_Transaksi: c.count,
      Total_Rp: c.total,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(s2.length ? s2 : [{ Info: 'Tidak ada data' }]), 'Ringkasan_Kategori');

    const s3 = report.accounts.map((a, i) => ({
      No: i + 1,
      Nama_Akun: a.name,
      Jenis: labelOf(a.account_type),
      Bank: a.bank_name || '-',
      No_Rekening: a.account_number || '-',
      Saldo_Awal_Rp: a.opening_balance,
      Total_Masuk_Rp: a.total_in,
      Total_Keluar_Rp: a.total_out,
      Saldo_Akhir_Rp: a.balance,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(s3), 'Saldo_Akun_Kas');

    const fname = `Laporan_Keuangan_BKM_${from || 'semua'}_sd_${to || 'semua'}.xlsx`;
    XLSX.writeFile(wb, fname);
    void fetch(`/api/reports?from=${from}&to=${to}&status=${status}&log_export=1`);
    notify(`Excel 3-sheet berhasil diunduh: ${fname}`, 'success');
  }

  function handlePrint() {
    void fetch(`/api/reports?from=${from}&to=${to}&status=${status}&log_export=1`);
    window.print();
  }

  return (
    <main className="content">
      {/* Header Kop Resmi saat Cetak / PDF */}
      <div className="print-only" style={{ textAlign: 'center', borderBottom: '2px solid #000', paddingBottom: 10, marginBottom: 14 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>{String(report?.profile?.name ?? 'BKM ASMAULHUSNA').toUpperCase()}</h2>
        <p style={{ margin: '2px 0', fontSize: 11 }}>{String(report?.profile?.address ?? '')}</p>
        <p style={{ margin: '4px 0 0', fontWeight: 700, fontSize: 12 }}>
          LAPORAN KEUANGAN BUKU KAS — PERIODE {formatTanggal(from)} s/d {formatTanggal(to)} ({labelOf(status)})
        </p>
      </div>

      <div className="row no-print" style={{ marginBottom: 14 }}>
        <div>
          <p className="eyebrow">PELAPORAN RESMI</p>
          <h1 className="h1">Laporan Keuangan BKM</h1>
          <p className="muted">Filter periode, akun kas, dan ekspor langsung ke Excel 3-sheet (.xlsx) atau Cetak / Simpan PDF A4.</p>
        </div>
        <div className="actions">
          <button type="button" className="btn gold" onClick={exportExcel} disabled={!report || loading}>
            ⬇ Ekspor Excel (.xlsx)
          </button>
          <button type="button" className="btn" onClick={handlePrint} disabled={!report || loading}>
            🖨 Cetak / PDF A4
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="card no-print" style={{ marginBottom: 16 }}>
        <div className="form-grid">
          <div className="field">
            <label>Dari Tanggal</label>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="field">
            <label>Sampai Tanggal</label>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="field">
            <label>Akun Kas / Rekening</label>
            <RoundedSelect
              value={accountId}
              onChange={setAccountId}
              options={[
                { value: 'ALL', label: 'Semua Akun Kas' },
                ...(report?.accounts ?? []).map((a) => ({ value: String(a.id), label: a.name })),
              ]}
              searchable={false}
              ariaLabel="Filter akun kas"
            />
          </div>
          <div className="field">
            <label>Status Transaksi</label>
            <RoundedSelect
              value={status}
              onChange={setStatus}
              options={[
                { value: 'approved', label: 'Disetujui (Resmi)' },
                { value: 'pending', label: 'Menunggu Persetujuan' },
                { value: 'rejected', label: 'Ditolak' },
                { value: 'ALL', label: 'Semua Status' },
              ]}
              searchable={false}
              ariaLabel="Filter status laporan"
            />
          </div>
          <div className="field">
            <label>Jenis Mutasi</label>
            <RoundedSelect
              value={type}
              onChange={setType}
              options={[
                { value: 'ALL', label: 'Masuk & Keluar' },
                { value: 'income', label: 'Hanya Pemasukan' },
                { value: 'expense', label: 'Hanya Pengeluaran' },
              ]}
              searchable={false}
              ariaLabel="Filter jenis transaksi"
            />
          </div>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}

      {report && (
        <>
          <section className="grid-4">
            <div className="card">
              <span className="muted">Saldo Awal Periode</span>
              <div className="metric-sm">{formatRupiah(report.summary.opening_balance)}</div>
            </div>
            <div className="card">
              <span className="muted">Total Pemasukan</span>
              <div className="metric-sm" style={{ color: 'var(--green)' }}>{formatRupiah(report.summary.total_income)}</div>
            </div>
            <div className="card">
              <span className="muted">Total Pengeluaran</span>
              <div className="metric-sm" style={{ color: 'var(--danger)' }}>{formatRupiah(report.summary.total_expense)}</div>
            </div>
            <div className="card">
              <span className="muted">Saldo Akhir Periode</span>
              <div className="metric-sm" style={{ color: 'var(--blue)' }}>{formatRupiah(report.summary.closing_balance)}</div>
            </div>
          </section>

          {/* Saldo per Akun Kas */}
          {report.accounts.length > 0 && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h3 className="h3" style={{ marginBottom: 10 }}>Posisi Saldo per Akun Kas / Rekening</h3>
              <div className="tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th>Nama Akun</th>
                      <th>Jenis</th>
                      <th>Bank / No. Rek</th>
                      <th className="num">Saldo Awal</th>
                      <th className="num">Total Masuk</th>
                      <th className="num">Total Keluar</th>
                      <th className="num">Saldo Terverifikasi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.accounts.map((a) => (
                      <tr key={a.id}>
                        <td><strong>{a.name}</strong></td>
                        <td><span className="pill blue">{labelOf(a.account_type)}</span></td>
                        <td>{[a.bank_name, a.account_number].filter(Boolean).join(' • ') || '—'}</td>
                        <td className="num">{formatRupiah(a.opening_balance)}</td>
                        <td className="num" style={{ color: 'var(--green)' }}>{formatRupiah(a.total_in)}</td>
                        <td className="num" style={{ color: 'var(--danger)' }}>{formatRupiah(a.total_out)}</td>
                        <td className="num" style={{ fontWeight: 800 }}>{formatRupiah(a.balance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Buku Kas Rinci */}
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Tanggal</th>
                  <th>Akun Kas</th>
                  <th>Kategori &amp; Keterangan</th>
                  <th>Metode / Bukti</th>
                  <th className="num">Pemasukan</th>
                  <th className="num">Pengeluaran</th>
                  <th className="num">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {status === 'approved' && (
                  <tr style={{ background: '#f7faf8', fontWeight: 700 }}>
                    <td colSpan={7}>Saldo Awal Periode ({formatTanggal(from)})</td>
                    <td className="num">{formatRupiah(report.summary.opening_balance)}</td>
                  </tr>
                )}
                {report.rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="muted" style={{ textAlign: 'center', padding: 24 }}>
                      Tidak ada transaksi pada periode &amp; filter ini.
                    </td>
                  </tr>
                ) : (
                  report.rows.map((r, i) => (
                    <tr key={r.id}>
                      <td className="muted">{i + 1}</td>
                      <td className="nowrap">{formatTanggal(r.transaction_date)}</td>
                      <td className="nowrap">{r.account_name || 'Kas Utama'}</td>
                      <td>
                        <strong>{r.category}</strong>
                        <div className="muted" style={{ fontSize: 11.5 }}>{r.description}</div>
                      </td>
                      <td className="nowrap" style={{ fontSize: 11.5 }}>
                        {[r.payment_method, r.reference_no].filter(Boolean).join(' • ') || '—'}
                      </td>
                      <td className="num" style={{ color: 'var(--green)', fontWeight: 700 }}>
                        {r.type === 'income' ? formatRupiah(r.amount) : '—'}
                      </td>
                      <td className="num" style={{ color: 'var(--danger)', fontWeight: 700 }}>
                        {r.type === 'expense' ? formatRupiah(r.amount) : '—'}
                      </td>
                      <td className="num" style={{ fontWeight: 700 }}>
                        {r.running_balance !== null ? formatRupiah(r.running_balance) : '—'}
                      </td>
                    </tr>
                  ))
                )}
                <tr style={{ background: '#eaf4ee', fontWeight: 800 }}>
                  <td colSpan={5}>TOTAL ({report.summary.count} transaksi)</td>
                  <td className="num" style={{ color: 'var(--green)' }}>{formatRupiah(report.summary.total_income)}</td>
                  <td className="num" style={{ color: 'var(--danger)' }}>{formatRupiah(report.summary.total_expense)}</td>
                  <td className="num">{formatRupiah(report.summary.closing_balance)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Tanda Tangan Cetak PDF */}
          <div className="print-only" style={{ marginTop: 28 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 40, textAlign: 'center', fontSize: 11 }}>
              <div>
                <p>Mengetahui,</p>
                <p style={{ fontWeight: 700 }}>Ketua BKM</p>
                <div style={{ height: 56 }} />
                <p style={{ textDecoration: 'underline', fontWeight: 700 }}>( __________________________ )</p>
              </div>
              <div>
                <p>Dicetak tanggal {formatTanggal(getTodayWib())}</p>
                <p style={{ fontWeight: 700 }}>Bendahara BKM</p>
                <div style={{ height: 56 }} />
                <p style={{ textDecoration: 'underline', fontWeight: 700 }}>( __________________________ )</p>
              </div>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
