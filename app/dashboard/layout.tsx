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
  let pendingPublic = 0;
  try {
    const [prof, pAds, pReqs] = await Promise.all([
      db.execute('SELECT name FROM mosque_profile WHERE id=1'),
      db.execute("SELECT COUNT(*) AS total FROM public_ads WHERE status='pending'"),
      db.execute("SELECT COUNT(*) AS total FROM public_requests WHERE status='menunggu'"),
    ]);
    if (prof.rows[0]?.name) mosqueName = String(prof.rows[0].name);
    pendingPublic = Number(pAds.rows[0]?.total ?? 0) + Number(pReqs.rows[0]?.total ?? 0);
  } catch {}

  return (
    <DashboardShell user={user} mosqueName={mosqueName} pendingPublic={pendingPublic}>
      {children}
    </DashboardShell>
  );
}
