import { notFound } from 'next/navigation';
import ModuleManager from '@/components/module-manager';
import { getSession } from '@/lib/auth';
import { getModule } from '@/lib/modules';
import { canApproveTransactions, hasModuleAction } from '@/lib/permissions';

export const dynamic = 'force-dynamic';

export default async function ResourcePage({
  params,
}: {
  params: Promise<{ resource: string }>;
}) {
  const { resource } = await params;
  const mod = getModule(resource);
  if (!mod) notFound();

  const user = await getSession();
  const role = user?.role ?? '';

  if (!hasModuleAction(role, mod.key, 'read')) {
    return (
      <main className="content">
        <div className="card" style={{ maxWidth: 520, margin: '40px auto', textAlign: 'center' }}>
          <p className="eyebrow">AKSES DIBATASI</p>
          <h1 className="h2" style={{ marginTop: 6 }}>Izin Tidak Mencukupi</h1>
          <p className="muted">
            Peran akun Anda tidak memiliki hak akses untuk membuka modul <strong>{mod.title}</strong>. Hubungi Ketua atau Super Admin bila diperlukan.
          </p>
        </div>
      </main>
    );
  }

  return (
    <ModuleManager
      mod={mod}
      perms={{
        canCreate: hasModuleAction(role, mod.key, 'create'),
        canUpdate: hasModuleAction(role, mod.key, 'update'),
        canDelete: hasModuleAction(role, mod.key, 'remove'),
        canApprove: mod.key === 'transactions' && canApproveTransactions(role),
      }}
    />
  );
}
