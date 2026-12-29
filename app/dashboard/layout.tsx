import { redirect } from 'next/navigation';
import { db, ensureDb } from '@/lib/db';
import { getSession, getUserCount } from '@/lib/auth';
import DashboardShell from '@/components/dashboard-shell';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await ensureDb();
  const userCount = await getUserCount();
  if (userCount === 0) redirect('/setup');
  const user = await getSession();
  if (!user) redirect('/login');

  let mosqueName = 'MASJID ASMAUL HUSNA';
  let pendingUmkm = 0;
  let pendingTx = 0;
  try {
    const [prof, pAds, pTx] = await Promise.all([
      db.execute('SELECT name FROM mosque_profile WHERE id=1'),
      db.execute(`SELECT COUNT(*) AS total FROM public_ads WHERE ad_group='umkm' AND status='pending'`),
      db.execute(`SELECT COUNT(*) AS total FROM transactions WHERE status='pending'`),
    ]);
    if (prof.rows[0]?.name) mosqueName = String(prof.rows[0].name);
    pendingUmkm = Number(pAds.rows[0]?.total ?? 0);
    pendingTx = Number(pTx.rows[0]?.total ?? 0);
  } catch {}

  return (
    <DashboardShell user={user} mosqueName={mosqueName} pendingUmkm={pendingUmkm} pendingTx={pendingTx}>
      {children}
    </DashboardShell>
  );
}
