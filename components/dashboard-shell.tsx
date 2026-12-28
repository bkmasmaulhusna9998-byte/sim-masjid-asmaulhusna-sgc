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
  hasModuleAction,
} from '@/lib/permissions';
import { modules } from '@/lib/modules';

const GROUPS: readonly ('Keuangan' | 'Organisasi' | 'Jamaah & Sosial' | 'Kesekretariatan')[] = [
  'Keuangan',
  'Organisasi',
  'Jamaah & Sosial',
  'Kesekretariatan',
];

function NavContent({ user, pathname, onNavigate }: { user: SessionUser; pathname: string; onNavigate?: () => void }) {
  const linkClass = (href: string) => (pathname === href ? 'active' : undefined);
  return (
    <nav className="nav">
      <div className="navtitle">Ringkasan</div>
      <Link href="/dashboard" className={linkClass('/dashboard')} onClick={onNavigate}>
        <span className="nav-dot" />Dashboard BKM
      </Link>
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
  children,
}: {
  user: SessionUser;
  mosqueName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => setDrawerOpen(false), [pathname]);

  const roleText = ROLE_LABELS[user.role as Role] ?? user.role.replaceAll('_', ' ');
  const initial = (user.name || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className="shell">
      <aside className="sidebar no-print">
        <div className="brand">
          <div className="brand-mark">م</div>
          <div style={{ minWidth: 0 }}>
            <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {mosqueName || 'BKM ASMAULHUSNA'}
            </div>
            <small>MANAJEMEN MASJID</small>
          </div>
        </div>
        <NavContent user={user} pathname={pathname} />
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
              <div className="brand-mark">م</div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {mosqueName || 'BKM ASMAULHUSNA'}
                </div>
                <small>MENU NAVIGASI</small>
              </div>
              <button type="button" className="drawer-close" aria-label="Tutup menu" onClick={() => setDrawerOpen(false)}>✕</button>
            </div>
            <NavContent user={user} pathname={pathname} onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}

      <div className="main">
        <header className="topbar no-print">
          <div className="topbar-left">
            <button type="button" className="mobile-menu-btn" aria-label="Buka menu navigasi" onClick={() => setDrawerOpen(true)}>☰</button>
            <strong className="mobilebrand">{mosqueName || 'BKM ASMAULHUSNA'}</strong>
            <span className="muted topbar-sub">Sistem Informasi Manajemen Masjid — Turso + Vercel</span>
          </div>
          <div className="topbar-right">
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
