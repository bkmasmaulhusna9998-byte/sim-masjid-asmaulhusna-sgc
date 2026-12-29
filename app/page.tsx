import PublicPortal from '@/components/public-portal';
import { getSession } from '@/lib/auth';
import { getPublicPortalData, type PublicPortalPayload } from '@/lib/public-data';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [session, initialResult] = await Promise.all([
    getSession().catch(() => null),
    getPublicPortalData()
      .then((data) => ({ data, error: '' }))
      .catch((err) => ({
        data: null as PublicPortalPayload | null,
        error: err instanceof Error ? err.message : 'Gagal memuat data portal masjid.',
      })),
  ]);

  return (
    <PublicPortal
      loggedUser={session}
      initialData={initialResult.data}
      initialError={initialResult.error}
    />
  );
}
