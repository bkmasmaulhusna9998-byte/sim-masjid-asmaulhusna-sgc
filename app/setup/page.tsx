import { redirect } from 'next/navigation';
import { getUserCount } from '@/lib/auth';
import SetupForm from '@/components/setup-form';

export const dynamic = 'force-dynamic';

export default async function SetupPage() {
  const userCount = await getUserCount();
  if (userCount > 0) redirect('/login');
  return <SetupForm />;
}
