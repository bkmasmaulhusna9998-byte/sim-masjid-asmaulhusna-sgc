import { redirect } from 'next/navigation';
import { db, ensureDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import DashboardShell from '@/components/dashboard-shell';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await ensureDb();

  const [user, batchRes] = await Promise.all([
    getSession(),
    db
      .batch(
        [
          { sql: 'SELECT COUNT(*) AS total FROM users' },
          { sql: 'SELECT name FROM mosque_profile WHERE id=1' },
          { sql: `SELECT COUNT(*) AS total FROM public_ads WHERE ad_group='umkm' AND status='pending'` },
          { sql: `SELECT COUNT(*) AS total FROM transactions WHERE status='pending'` },
        ],
        'read'
      )
      .catch(() => null),
  ]);

  const userCount = Number(batchRes?.[0]?.rows[0]?.total ?? 1);
  if (userCount === 0) redirect('/setup');
  if (!user) redirect('/login');

  const mosqueName = batchRes?.[1]?.rows[0]?.name ? String(batchRes[1].rows[0].name) : 'MASJID ASMAUL HUSNA';
  const pendingUmkm = Number(batchRes?.[2]?.rows[0]?.total ?? 0);
  const pendingTx = Number(batchRes?.[3]?.rows[0]?.total ?? 0);

  return (
    <DashboardShell user={user} mosqueName={mosqueName} pendingUmkm={pendingUmkm} pendingTx={pendingTx}>
      {children}
    </DashboardShell>
  );
}
