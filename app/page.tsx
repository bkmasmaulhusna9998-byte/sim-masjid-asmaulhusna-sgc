import PublicPortal from '@/components/public-portal';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const session = await getSession();
  return <PublicPortal loggedUser={session} />;
}
