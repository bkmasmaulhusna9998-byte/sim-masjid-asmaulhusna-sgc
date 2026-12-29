import Link from 'next/link';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { canApproveTransactions } from '@/lib/permissions';
import { formatDateTimeWib, formatRupiah, formatTanggal } from '@/lib/format';
import { getOnlinePrayerTimes, getWibDateStr } from '@/lib/prayer';
import { isInstagramConfigured } from '@/lib/instagram';
import ApprovalActions from '@/components/approval-actions';

export const dynamic = 'force-dynamic';

export default async function DashboardHomePage() {
  const today = getWibDateStr(0);

  const [user, batchRes] = await Promise.all([
    getSession(),
    db.batch(
      [
        { sql: 'SELECT COALESCE(SUM(opening_balance), 0) AS total FROM financial_accounts WHERE is_active=1' },
        {
          sql: `SELECT
                  COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END), 0) AS total_in,
                  COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END), 0) AS total_out
                FROM transactions
                WHERE status='approved'`,
        },
        {
          sql: `SELECT t.id, t.transaction_date, t.type, t.category, t.description, t.amount, u.name AS created_by_name
                FROM transactions t
                LEFT JOIN users u ON u.id = t.created_by
                WHERE t.status='pending'
                ORDER BY t.id DESC
                LIMIT 5`,
        },
        { sql: `SELECT COUNT(*) AS total FROM public_ads WHERE ad_group='umkm' AND status='pending'` },
        {
          sql: 'SELECT * FROM friday_schedules WHERE friday_date >= ? ORDER BY friday_date ASC LIMIT 1',
          args: [today],
        },
        { sql: 'SELECT * FROM ig_post_logs ORDER BY id DESC LIMIT 1' },
        { sql: 'SELECT prayer_city_id, prayer_city, prayer_lat, prayer_lng, prayer_offset_min, subuh, dzuhur, ashar, maghrib, isya FROM public_settings WHERE id=1' },
        { sql: 'SELECT * FROM prayer_cache WHERE date_str = ? LIMIT 1', args: [today] },
      ],
      'read'
    ),
  ]);

  const canApprove = user ? canApproveTransactions(user.role) : false;
  const [accountsRes, txTotalsRes, pendingTxRes, pendingUmkmRes, nextFridayRes, lastIgRes, prayerCfgRes, prayerCacheRes] = batchRes;

  const prayerToday = await getOnlinePrayerTimes({
    dateStr: today,
    prefetchedCfg: (prayerCfgRes.rows[0] ?? null) as Record<string, unknown> | null,
    prefetchedCacheRow: (prayerCacheRes.rows[0] ?? null) as Record<string, unknown> | null,
  });

  const opening = Number(accountsRes.rows[0]?.total ?? 0);
  const totalIn = Number(txTotalsRes.rows[0]?.total_in ?? 0);
  const totalOut = Number(txTotalsRes.rows[0]?.total_out ?? 0);
  const saldo = opening + totalIn - totalOut;
  const pendingUmkm = Number(pendingUmkmRes.rows[0]?.total ?? 0);
  const nextFriday = nextFridayRes.rows[0] ?? null;
  const lastIg = lastIgRes.rows[0] ?? null;
  const igReady = isInstagramConfigured();

  return (
    <main className="content">
      <div className="row" style={{ marginBottom: 16 }}>
        <div>
          <p className="eyebrow">BERANDA PANEL INTERNAL</p>
          <h1 className="h1">Assalamu&apos;alaikum, {user?.name}</h1>
          <p className="muted">Ringkasan operasional Masjid Asmaul Husna hari ini ({formatTanggal(today)}).</p>
        </div>
        <div className="actions">
          <Link href="/dashboard/ibadah?tab=ig" className="btn gold sm">📸 Studio Auto-Post IG</Link>
          <Link href="/dashboard/keuangan" className="btn sm">+ Catat Kas</Link>
        </div>
      </div>

      <div className="grid-3">
        <div className="card card-hero">
          <span className="muted">Saldo Kas Terverifikasi</span>
          <div className="metric" style={{ color: '#E8D29B' }}>{formatRupiah(saldo)}</div>
          <div className="muted" style={{ fontSize: 11.5 }}>
            Masuk {formatRupiah(totalIn)} • Keluar {formatRupiah(totalOut)}
          </div>
        </div>

        <div className="card">
          <span className="muted">Antrean Tugas Pengurus</span>
          <div className="metric">{pendingTxRes.rows.length + pendingUmkm}</div>
          <div className="actions" style={{ marginTop: 4 }}>
            <Link href="/dashboard/keuangan" className="pill pending">{pendingTxRes.rows.length} Kas Menunggu</Link>
            <Link href="/dashboard/umkm" className="pill gold">{pendingUmkm} UMKM Baru</Link>
          </div>
        </div>

        <div className="card">
          <span className="muted">Auto-Post Instagram (22:30 WIB)</span>
          <div className="metric" style={{ fontSize: 20 }}>
            {igReady ? 'Terhubung API ✓' : 'Mode Unduh PNG'}
          </div>
          <div className="muted" style={{ fontSize: 11.5 }}>
            {lastIg
              ? `Terakhir: ${String(lastIg.post_type).toUpperCase()} (${String(lastIg.status)}) • ${formatDateTimeWib(lastIg.created_at)}`
              : 'Belum ada riwayat posting. Buka Studio IG untuk uji coba.'}
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="row" style={{ marginBottom: 10 }}>
            <div>
              <h3 className="h3">Jadwal Sholat Online ({prayerToday.city_name})</h3>
              <p className="muted" style={{ fontSize: 12 }}>Sumber: {prayerToday.source.toUpperCase()} Kemenag RI</p>
            </div>
            <Link href="/dashboard/ibadah" className="btn secondary sm">Atur Kota</Link>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 8 }}>
            {[
              ['Subuh', prayerToday.subuh],
              ['Dzuhur', prayerToday.dzuhur],
              ['Ashar', prayerToday.ashar],
              ['Maghrib', prayerToday.maghrib],
              ['Isya', prayerToday.isya],
            ].map(([n, t]) => (
              <div key={n} style={{ padding: '10px 6px', borderRadius: 12, background: '#FAF5EB', border: '1px solid #E3DAC8', textAlign: 'center' }}>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: '#6B5C3A' }}>{n}</div>
                <div style={{ fontWeight: 800, fontSize: 15, color: '#1C432A', marginTop: 2 }}>{t}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="row" style={{ marginBottom: 10 }}>
            <div>
              <h3 className="h3">Petugas Jumat Terdekat</h3>
              <p className="muted" style={{ fontSize: 12 }}>
                {nextFriday ? formatTanggal(String(nextFriday.friday_date)) : 'Belum dijadwalkan'}
              </p>
            </div>
            <Link href="/dashboard/ibadah" className="btn secondary sm">Kelola Jadwal</Link>
          </div>
          {nextFriday ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12.5 }}>
              <div style={{ padding: '8px 10px', borderRadius: 10, background: '#FAF5EB' }}>
                <span className="muted" style={{ fontSize: 10.5 }}>Khatib</span>
                <strong style={{ display: 'block', color: '#1C432A' }}>{String(nextFriday.khatib)}</strong>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: 10, background: '#FAF5EB' }}>
                <span className="muted" style={{ fontSize: 10.5 }}>Imam</span>
                <strong style={{ display: 'block', color: '#1C432A' }}>{String(nextFriday.imam || '—')}</strong>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: 10, background: '#FAF5EB' }}>
                <span className="muted" style={{ fontSize: 10.5 }}>Muadzin</span>
                <strong style={{ display: 'block' }}>{String(nextFriday.muadzin || '—')}</strong>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: 10, background: '#FAF5EB' }}>
                <span className="muted" style={{ fontSize: 10.5 }}>Bilal</span>
                <strong style={{ display: 'block' }}>{String(nextFriday.bilal || '—')}</strong>
              </div>
            </div>
          ) : (
            <p className="muted">Silakan tambahkan jadwal petugas Jumat di menu Ibadah &amp; Program.</p>
          )}
        </div>
      </div>

      <div className="card">
        <div className="row" style={{ marginBottom: 12 }}>
          <div>
            <h3 className="h3">Transaksi Kas Menunggu Persetujuan Ketua</h3>
            <p className="muted" style={{ fontSize: 12 }}>Transaksi baru masuk saldo website setelah disetujui Ketua / Super Admin.</p>
          </div>
          <Link href="/dashboard/keuangan" className="btn secondary sm">Buka Keuangan →</Link>
        </div>

        {pendingTxRes.rows.length === 0 ? (
          <p className="muted" style={{ padding: '12px 0' }}>Tidak ada transaksi yang menunggu persetujuan.</p>
        ) : (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Jenis &amp; Kategori</th>
                  <th>Keterangan</th>
                  <th>Nominal</th>
                  {canApprove && <th>Persetujuan</th>}
                </tr>
              </thead>
              <tbody>
                {pendingTxRes.rows.map((tx) => (
                  <tr key={Number(tx.id)}>
                    <td className="nowrap">{formatTanggal(String(tx.transaction_date))}</td>
                    <td className="nowrap">
                      <span className={`pill ${tx.type === 'income' ? 'approved' : 'rejected'}`}>
                        {tx.type === 'income' ? 'Masuk' : 'Keluar'}
                      </span>{' '}
                      <strong>{String(tx.category)}</strong>
                    </td>
                    <td>{String(tx.description)}</td>
                    <td className="nowrap"><strong>{formatRupiah(Number(tx.amount))}</strong></td>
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
        )}
      </div>
    </main>
  );
}
