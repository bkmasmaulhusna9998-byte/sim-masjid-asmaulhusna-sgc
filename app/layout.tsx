import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ToastProvider } from '@/components/toast-provider';

export const metadata: Metadata = {
  title: 'MASJID ASMAUL HUSNA — Portal Warga & SIM BKM',
  description: 'Website resmi Masjid Asmaul Husna: program masjid, jadwal sholat, iklan UMKM warga, transparansi kas terverifikasi, dan panel internal BKM.',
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
