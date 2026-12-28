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

  let mosqueName = 'BKM ASMAULHUSNA';
  try {
    const r = await db.execute('SELECT name FROM mosque_profile WHERE id=1');
    if (r.rows[0]?.name) mosqueName = String(r.rows[0].name);
  } catch {}

  return (
    <DashboardShell user={user} mosqueName={mosqueName}>
      {children}
    </DashboardShell>
  );
}
