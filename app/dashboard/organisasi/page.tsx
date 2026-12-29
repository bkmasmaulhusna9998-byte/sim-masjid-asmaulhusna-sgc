import OrganisasiWorkspace from '@/components/organisasi-workspace';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function OrganisasiPage() {
  const user = await getSession();
  return <OrganisasiWorkspace role={user?.role ?? ''} />;
}
