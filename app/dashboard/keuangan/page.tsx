import KeuanganWorkspace from '@/components/keuangan-workspace';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function KeuanganPage() {
  const user = await getSession();
  return <KeuanganWorkspace role={user?.role ?? ''} />;
}
