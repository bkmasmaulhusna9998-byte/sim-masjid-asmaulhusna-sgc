'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import LogoutButton from '@/components/logout-button';
import type { SessionUser } from '@/lib/auth';
import {
  ROLE_LABELS,
  type Role,
  canAccessAudit,
  canAccessBackup,
  canAccessReports,
  canAccessUsers,
  canManagePublicPortal,
  hasModuleAction,
} from '@/lib/permissions';
import { modules } from '@/lib/modules';

const GROUPS: readonly ('Keuangan' | 'Organisasi' | 'Jamaah & Sosial' | 'Kesekretariatan')[] = [
  'Keuangan',
  'Organisasi',
  'Jamaah & Sosial',
  'Kesekretariatan',
];

function NavContent({
  user,
  pathname,
  pendingPublic,
  onNavigate,
}: {
  user: SessionUser;
  pathname: string;
  pendingPublic: number;
  onNavigate?: () => void;
}) {
  const linkClass = (href: string) => (pathname === href ? 'active' : undefined);
  return (
    <nav className="nav">
      <div className="navtitle">Ringkasan &amp; Website</div>
      <Link href="/dashboard" className={linkClass('/dashboard')} onClick={onNavigate}>
        <span className="nav-dot" />Dashboard BKM
      </Link>
      {canManagePublicPortal(user.role) && (
        <Link href="/dashboard/publik" className={linkClass('/dashboard/publik')} onClick={onNavigate} style={{ justifyContent: 'space-between' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="nav-dot" />Portal Publik &amp; Iklan
          </span>
          {pendingPublic > 0 && (
            <span style={{ padding: '1px 7px', borderRadius: 999, background: '#C3AB74', color: '#0E2618', fontSize: 10, fontWeight: 800 }}>
              {pendingPublic}
            </span>
          )}
        </Link>
      )}
      {canAccessReports(user.role) && (
        <Link href="/dashboard/reports" className={linkClass('/dashboard/reports')} onClick={onNavigate}>
          <span className="nav-dot" />Laporan Keuangan
        </Link>
      )}
      {GROUPS.map((group) => {
        const visible = modules.filter((m) => m.group === group && hasModuleAction(user.role, m.key, 'read'));
        if (visible.length === 0) return null;
        return (
          <div key={group} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div className="navtitle">{group}</div>
            {visible.map((m) => (
              <Link key={m.key} href={`/dashboard/${m.key}`} className={linkClass(`/dashboard/${m.key}`)} onClick={onNavigate}>
                <span className="nav-dot" />{m.title}
              </Link>
            ))}
          </div>
        );
      })}
      <div className="navtitle">Sistem &amp; Akun</div>
      <Link href="/dashboard/profile" className={linkClass('/dashboard/profile')} onClick={onNavigate}>
        <span className="nav-dot" />Profil Masjid
      </Link>
      {canAccessUsers(user.role) && (
        <Link href="/dashboard/users" className={linkClass('/dashboard/users')} onClick={onNavigate}>
          <span className="nav-dot" />Pengguna &amp; Akses
        </Link>
      )}
      {canAccessAudit(user.role) && (
        <Link href="/dashboard/audit" className={linkClass('/dashboard/audit')} onClick={onNavigate}>
          <span className="nav-dot" />Audit Aktivitas
        </Link>
      )}
      {canAccessBackup(user.role) && (
        <Link href="/dashboard/backup" className={linkClass('/dashboard/backup')} onClick={onNavigate}>
          <span className="nav-dot" />Backup Data
        </Link>
      )}
      <Link href="/dashboard/account" className={linkClass('/dashboard/account')} onClick={onNavigate}>
        <span className="nav-dot" />Keamanan Akun
      </Link>
    </nav>
  );
}

export default function DashboardShell({
  user,
  mosqueName,
  pendingPublic = 0,
  children,
}: {
  user: SessionUser;
  mosqueName: string;
  pendingPublic?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => { setDrawerOpen(false); }, [pathname]);

  const roleText = ROLE_LABELS[user.role as Role] ?? user.role.replaceAll('_', ' ');
  const initial = (user.name || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className="shell">
      <aside className="sidebar no-print">
        <div className="brand">
          <img
            src="/logo-bkm.png"
            alt="Logo BKM"
            style={{ width: 38, height: 38, borderRadius: 11, objectFit: 'cover', border: '1.5px solid #C3AB74', flexShrink: 0 }}
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {mosqueName || 'MASJID ASMAUL HUSNA'}
            </div>
            <small>PANEL INTERNAL BKM</small>
          </div>
        </div>
        <NavContent user={user} pathname={pathname} pendingPublic={pendingPublic} />
      </aside>

      {drawerOpen && (
        <div
          className="drawer-backdrop no-print"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <div className="drawer-panel">
            <div className="brand" style={{ paddingBottom: 14 }}>
              <img
                src="/logo-bkm.png"
                alt="Logo BKM"
                style={{ width: 36, height: 36, borderRadius: 10, objectFit: 'cover', border: '1.5px solid #C3AB74', flexShrink: 0 }}
              />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {mosqueName || 'MASJID ASMAUL HUSNA'}
                </div>
                <small>MENU INTERNAL</small>
              </div>
              <button type="button" className="drawer-close" aria-label="Tutup menu" onClick={() => setDrawerOpen(false)}>✕</button>
            </div>
            <NavContent user={user} pathname={pathname} pendingPublic={pendingPublic} onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}

      <div className="main">
        <header className="topbar no-print">
          <div className="topbar-left">
            <button type="button" className="mobile-menu-btn" aria-label="Buka menu navigasi" onClick={() => setDrawerOpen(true)}>☰</button>
            <strong className="mobilebrand">{mosqueName || 'MASJID ASMAUL HUSNA'}</strong>
            <span className="muted topbar-sub">Panel Internal SIM BKM — Terpisah dari Portal Publik Warga</span>
          </div>
          <div className="topbar-right">
            <Link href="/" className="btn gold sm" title="Lihat tampilan website publik warga">
              🌐 Portal Warga
            </Link>
            <Link href="/dashboard/account" className="user-chip" title="Ganti password akun saya">
              <span className="user-avatar">{initial}</span>
              <span className="user-name-hide" style={{ lineHeight: 1.2 }}>
                <strong style={{ display: 'block', fontSize: 12 }}>{user.name}</strong>
                <span className="muted" style={{ fontSize: 10.5 }}>{roleText}</span>
              </span>
            </Link>
            <LogoutButton />
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
