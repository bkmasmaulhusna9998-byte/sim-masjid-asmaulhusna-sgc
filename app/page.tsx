import { redirect } from 'next/navigation';
import { getSession, getUserCount } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const userCount = await getUserCount();
  if (userCount === 0) redirect('/setup');
  const user = await getSession();
  redirect(user ? '/dashboard' : '/login');
}
