import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ToastProvider } from '@/components/toast-provider';

export const metadata: Metadata = {
  title: 'BKM ASMAULHUSNA — Sistem Informasi Manajemen Masjid',
  description: 'Aplikasi manajemen masjid berbasis Next.js, Turso libSQL, dan Vercel.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
