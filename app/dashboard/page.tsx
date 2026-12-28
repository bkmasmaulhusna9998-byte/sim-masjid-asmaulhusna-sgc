import Link from 'next/link';
import { db, ensureDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { formatRupiah, formatTanggal } from '@/lib/format';
import { canAccessReports, canApproveTransactions, hasModuleAction } from '@/lib/permissions';
import ApprovalActions from '@/components/approval-actions';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  await ensureDb();
  const user = await getSession();
  const role = user?.role ?? 'operator';
  const canSeeFinance = hasModuleAction(role, 'transactions', 'read');
  const canApprove = canApproveTransactions(role);

  const [
    openingRes,
    incomeRes,
    expenseRes,
    pendingCountRes,
    pendingListRes,
    monthlyRes,
    programsRes,
    assetsRes,
    activitiesRes,
    upcomingRes,
  ] = await Promise.all([
    db.execute('SELECT COALESCE(SUM(opening_balance),0) AS total FROM financial_accounts WHERE is_active=1'),
    db.execute("SELECT COALESCE(SUM(amount),0) AS total FROM transactions WHERE type='income' AND status='approved'"),
    db.execute("SELECT COALESCE(SUM(amount),0) AS total FROM transactions WHERE type='expense' AND status='approved'"),
    db.execute("SELECT COUNT(*) AS total FROM transactions WHERE status='pending'"),
    canSeeFinance
      ? db.execute(
          `SELECT t.id, t.transaction_date, t.type, t.category, t.description, t.amount, u.name AS created_by_name
           FROM transactions t
           LEFT JOIN users u ON u.id = t.created_by
           WHERE t.status='pending'
           ORDER BY t.transaction_date DESC, t.id DESC
           LIMIT 8`
        )
      : Promise.resolve({ rows: [] as Record<string, unknown>[] }),
    canSeeFinance
      ? db.execute(
          `SELECT substr(transaction_date, 1, 7) AS ym,
                  COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END), 0) AS total_in,
                  COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END), 0) AS total_out
           FROM transactions
           WHERE status='approved'
           GROUP BY substr(transaction_date, 1, 7)
           ORDER BY ym DESC
           LIMIT 6`
        )
      : Promise.resolve({ rows: [] as Record<string, unknown>[] }),
    db.execute('SELECT COUNT(*) AS total FROM programs'),
    db.execute('SELECT COUNT(*) AS total FROM assets'),
    db.execute("SELECT COUNT(*) AS total FROM activities WHERE activity_date >= date('now')"),
    db.execute(
      `SELECT id, title, activity_date, location, status
       FROM activities
       WHERE activity_date >= date('now')
       ORDER BY activity_date ASC
       LIMIT 5`
    ),
  ]);

  const openingTotal = Number(openingRes.rows[0]?.total ?? 0);
  const incomeTotal = Number(incomeRes.rows[0]?.total ?? 0);
  const expenseTotal = Number(expenseRes.rows[0]?.total ?? 0);
  const saldo = openingTotal + incomeTotal - expenseTotal;
  const pendingCount = Number(pendingCountRes.rows[0]?.total ?? 0);

  const chartData = [...monthlyRes.rows].reverse().map((r) => ({
    ym: String(r.ym ?? ''),
    inVal: Number(r.total_in ?? 0),
    outVal: Number(r.total_out ?? 0),
  }));
  const maxBar = Math.max(1, ...chartData.flatMap((c) => [c.inVal, c.outVal]));

  return (
    <main className="content">
      <div className="row" style={{ marginBottom: 12 }}>
        <div>
          <p className="eyebrow">RINGKASAN MANAJEMEN</p>
          <h1 className="h1">Dashboard BKM</h1>
          <p className="muted">Ringkasan kondisi keuangan terverifikasi, administrasi, dan agenda masjid.</p>
        </div>
        <div className="actions">
          {canAccessReports(role) && (
            <Link href="/dashboard/reports" className="btn gold">
              Laporan PDF / Excel →
            </Link>
          )}
          {hasModuleAction(role, 'transactions', 'create') && (
            <Link href="/dashboard/transactions" className="btn">
              + Catat Transaksi
            </Link>
          )}
        </div>
      </div>

      {canSeeFinance && (
        <section className="grid-4">
          <div className="card card-hero">
            <span className="muted">Saldo Kas Terverifikasi</span>
            <div className="metric" style={{ color: '#f6df97' }}>{formatRupiah(saldo)}</div>
            <span className="pill gold">Saldo awal + transaksi disetujui</span>
          </div>
          <div className="card">
            <span className="muted">Total Pemasukan</span>
            <div className="metric" style={{ color: 'var(--green)' }}>{formatRupiah(incomeTotal)}</div>
            <span className="pill approved">Disetujui</span>
          </div>
          <div className="card">
            <span className="muted">Total Pengeluaran</span>
            <div className="metric" style={{ color: 'var(--danger)' }}>{formatRupiah(expenseTotal)}</div>
            <span className="pill blue">Tercatat</span>
          </div>
          <div className="card">
            <span className="muted">Menunggu Persetujuan</span>
            <div className="metric" style={{ color: pendingCount > 0 ? 'var(--amber)' : 'var(--green)' }}>
              {pendingCount}
            </div>
            <span className={`pill ${pendingCount > 0 ? 'pending' : 'approved'}`}>
              {pendingCount > 0 ? 'Perlu verifikasi Ketua' : 'Semua terverifikasi'}
            </span>
          </div>
        </section>
      )}

      <section className="grid-4">
        <div className="card">
          <span className="muted">Program Kerja</span>
          <div className="metric">{String(programsRes.rows[0]?.total ?? 0)}</div>
          <Link href="/dashboard/programs" className="muted" style={{ color: 'var(--green)', fontWeight: 700, fontSize: 12 }}>Lihat program →</Link>
        </div>
        <div className="card">
          <span className="muted">Inventaris &amp; Aset</span>
          <div className="metric">{String(assetsRes.rows[0]?.total ?? 0)}</div>
          <Link href="/dashboard/assets" className="muted" style={{ color: 'var(--green)', fontWeight: 700, fontSize: 12 }}>Lihat aset →</Link>
        </div>
        <div className="card">
          <span className="muted">Kegiatan Mendatang</span>
          <div className="metric">{String(activitiesRes.rows[0]?.total ?? 0)}</div>
          <Link href="/dashboard/activities" className="muted" style={{ color: 'var(--green)', fontWeight: 700, fontSize: 12 }}>Lihat agenda →</Link>
        </div>
        <div className="card">
          <span className="muted">Status Database</span>
          <div className="metric" style={{ color: 'var(--green)' }}>Aktif</div>
          <span className="pill approved">Turso 18 tabel siap</span>
        </div>
      </section>

      <section className="grid-2">
        {canSeeFinance && (
          <div className="card">
            <div className="row" style={{ marginBottom: 8 }}>
              <div>
                <h3 className="h3">Arus Kas 6 Bulan Terakhir</h3>
                <p className="muted" style={{ fontSize: 12 }}>Transaksi berstatus Disetujui (Hijau = Masuk, Emas = Keluar)</p>
              </div>
            </div>
            {chartData.length === 0 ? (
              <p className="muted" style={{ padding: '24px 0', textAlign: 'center' }}>Belum ada transaksi disetujui.</p>
            ) : (
              <div className="chart-bars">
                {chartData.map((c) => (
                  <div key={c.ym} className="chart-col" title={`${c.ym} | Masuk: ${formatRupiah(c.inVal)} | Keluar: ${formatRupiah(c.outVal)}`}>
                    <div className="chart-pair">
                      <div className="bar in" style={{ height: `${Math.max(4, Math.round((c.inVal / maxBar) * 124))}px` }} />
                      <div className="bar out" style={{ height: `${Math.max(4, Math.round((c.outVal / maxBar) * 124))}px` }} />
                    </div>
                    <span className="chart-lbl">{c.ym.slice(5)}/{c.ym.slice(2, 4)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="card">
          <div className="row" style={{ marginBottom: 10 }}>
            <div>
              <h3 className="h3">Agenda Kegiatan Terdekat</h3>
              <p className="muted" style={{ fontSize: 12 }}>Jadwal kegiatan masjid mulai hari ini</p>
            </div>
            <Link href="/dashboard/activities" className="btn secondary sm">Semua</Link>
          </div>
          {upcomingRes.rows.length === 0 ? (
            <p className="muted" style={{ padding: '24px 0', textAlign: 'center' }}>Belum ada kegiatan terjadwal.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {upcomingRes.rows.map((a) => (
                <div key={Number(a.id)} className="row" style={{ padding: '9px 12px', borderRadius: 12, background: '#f7faf8', border: '1px solid var(--line)' }}>
                  <div>
                    <strong style={{ fontSize: 13 }}>{String(a.title)}</strong>
                    <div className="muted" style={{ fontSize: 11.5 }}>
                      {formatTanggal(a.activity_date)} • {String(a.location || 'Masjid')}
                    </div>
                  </div>
                  <span className={`pill ${String(a.status ?? 'planned')}`}>{String(a.status ?? 'planned')}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {canSeeFinance && pendingListRes.rows.length > 0 && (
        <div className="card" style={{ marginTop: 14 }}>
          <div className="row" style={{ marginBottom: 12 }}>
            <div>
              <h3 className="h3">Antrean Persetujuan Transaksi ({pendingCount})</h3>
              <p className="muted" style={{ fontSize: 12 }}>
                {canApprove
                  ? 'Setujui atau tolak transaksi yang baru dicatat Bendahara.'
                  : 'Menunggu verifikasi Ketua / Super Admin.'}
              </p>
            </div>
            <Link href="/dashboard/transactions" className="btn secondary sm">Buka Keuangan →</Link>
          </div>
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Jenis</th>
                  <th>Kategori &amp; Keterangan</th>
                  <th className="num">Nominal</th>
                  <th>Pencatat</th>
                  {canApprove && <th>Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {pendingListRes.rows.map((tx) => (
                  <tr key={Number(tx.id)}>
                    <td className="nowrap">{formatTanggal(tx.transaction_date)}</td>
                    <td>
                      <span className={`pill ${tx.type === 'income' ? 'approved' : 'rejected'}`}>
                        {tx.type === 'income' ? 'Masuk' : 'Keluar'}
                      </span>
                    </td>
                    <td>
                      <strong>{String(tx.category)}</strong>
                      <div className="muted" style={{ fontSize: 11.5 }}>{String(tx.description)}</div>
                    </td>
                    <td className="num" style={{ fontWeight: 800 }}>{formatRupiah(tx.amount)}</td>
                    <td className="nowrap" style={{ fontSize: 12 }}>{String(tx.created_by_name ?? '—')}</td>
                    {canApprove && (
                      <td className="nowrap">
                        <ApprovalActions id={Number(tx.id)} description={String(tx.description)} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </main>
  );
}
