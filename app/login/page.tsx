import { redirect } from 'next/navigation';
import { getSession, getUserCount } from '@/lib/auth';
import LoginForm from '@/components/login-form';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const userCount = await getUserCount();
  if (userCount === 0) redirect('/setup');
  const user = await getSession();
  if (user) redirect('/dashboard');
  return <LoginForm />;
}
