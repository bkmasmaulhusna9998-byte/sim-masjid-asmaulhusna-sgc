'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import LogoutButton from '@/components/logout-button';
import type { SessionUser } from '@/lib/auth';
import { ROLE_LABELS, type Role } from '@/lib/permissions';

const MAIN_MENUS = [
  { href: '/dashboard', label: 'Beranda', short: 'Beranda', icon: '⌂', match: ['/dashboard'] },
  { href: '/dashboard/ibadah', label: 'Ibadah & Program', short: 'Ibadah', icon: '🕌', match: ['/dashboard/ibadah', '/dashboard/publik'] },
  { href: '/dashboard/keuangan', label: 'Keuangan & Sosial', short: 'Keuangan', icon: '💰', match: ['/dashboard/keuangan', '/dashboard/reports', '/dashboard/transactions', '/dashboard/financial_accounts', '/dashboard/social_assistance'] },
  { href: '/dashboard/umkm', label: 'UMKM Warga', short: 'UMKM', icon: '🏪', match: ['/dashboard/umkm'] },
  { href: '/dashboard/organisasi', label: 'IRMA & Pengurus', short: 'IRMA', icon: '👥', match: ['/dashboard/organisasi', '/dashboard/users', '/dashboard/profile', '/dashboard/account', '/dashboard/committee_members', '/dashboard/assets', '/dashboard/meetings', '/dashboard/documents'] },
] as const;

function isMenuActive(pathname: string, item: (typeof MAIN_MENUS)[number]): boolean {
  if (item.href === '/dashboard') return pathname === '/dashboard';
  return item.match.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function NavList({
  pathname,
  pendingUmkm,
  pendingTx,
  onNavigate,
}: {
  pathname: string;
  pendingUmkm: number;
  pendingTx: number;
  onNavigate?: () => void;
}) {
  return (
    <nav className="nav" style={{ gap: 6, marginTop: 10 }}>
      <div className="navtitle">Menu Utama (5 Modul)</div>
      {MAIN_MENUS.map((m) => {
        const active = isMenuActive(pathname, m);
        const badge = m.href === '/dashboard/umkm' ? pendingUmkm : m.href === '/dashboard/keuangan' ? pendingTx : 0;
        return (
          <Link
            key={m.href}
            href={m.href}
            className={active ? 'active' : undefined}
            onClick={onNavigate}
            style={{ justifyContent: 'space-between', padding: '11px 13px', fontSize: 13.5 }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 15, width: 20, textAlign: 'center' }}>{m.icon}</span>
              <span>{m.label}</span>
            </span>
            {badge > 0 && (
              <span style={{ padding: '1px 7px', borderRadius: 999, background: '#C3AB74', color: '#0E2618', fontSize: 10, fontWeight: 800 }}>
                {badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export default function DashboardShell({
  user,
  mosqueName,
  pendingUmkm = 0,
  pendingTx = 0,
  children,
}: {
  user: SessionUser;
  mosqueName: string;
  pendingUmkm?: number;
  pendingTx?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  const roleText = ROLE_LABELS[user.role as Role] ?? user.role.replaceAll('_', ' ');
  const initial = (user.name || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className="shell">
      <aside className="sidebar no-print">
        <div className="brand">
          <img
            src="/logo-bkm.png"
            alt="Logo BKM"
            style={{ width: 40, height: 40, borderRadius: 12, objectFit: 'cover', border: '1.5px solid #C3AB74', flexShrink: 0 }}
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {mosqueName || 'MASJID ASMAUL HUSNA'}
            </div>
            <small>PANEL INTERNAL BKM</small>
          </div>
        </div>
        <NavList pathname={pathname} pendingUmkm={pendingUmkm} pendingTx={pendingTx} />
        <div style={{ marginTop: 'auto', padding: '14px 12px 6px', borderTop: '1px solid rgba(255,255,255,0.1)', fontSize: 11, color: '#B7CCB9', lineHeight: 1.5 }}>
          <strong style={{ color: '#E8D29B', display: 'block', marginBottom: 2 }}>Auto-Post IG Aktif</strong>
          Jadwal sholat, kajian, program &amp; UMKM siap terbit ke Story (Kas khusus web).
        </div>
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
            <NavList pathname={pathname} pendingUmkm={pendingUmkm} pendingTx={pendingTx} onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}

      <div className="main">
        <header className="topbar no-print">
          <div className="topbar-left">
            <button type="button" className="mobile-menu-btn" aria-label="Buka menu navigasi" onClick={() => setDrawerOpen(true)}>☰</button>
            <strong className="mobilebrand">{mosqueName || 'MASJID ASMAUL HUSNA'}</strong>
            <span className="muted topbar-sub">Panel Internal SIM BKM — 5 Menu Ringkas</span>
          </div>
          <div className="topbar-right">
            <Link href="/" className="btn gold sm" title="Lihat tampilan website publik warga">
              🌐 Portal Warga
            </Link>
            <Link href="/dashboard/organisasi?tab=akun" className="user-chip" title="Profil & ganti password">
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

        <nav className="dash-mobile-nav no-print" aria-label="Navigasi Internal Mobile">
          {MAIN_MENUS.map((m) => (
            <Link key={m.href} href={m.href} className={isMenuActive(pathname, m) ? 'active' : undefined}>
              {m.short}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
