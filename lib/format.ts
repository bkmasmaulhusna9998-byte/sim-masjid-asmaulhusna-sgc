export function formatRupiah(value: unknown): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatTanggal(iso?: unknown): string {
  if (!iso) return '—';
  const s = String(iso);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return s;
  const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const idx = Math.max(0, Math.min(11, Number(m[2]) - 1));
  return `${Number(m[3])} ${bulan[idx]} ${m[1]}`;
}

export function formatDateTimeWib(raw?: unknown): string {
  if (!raw) return '—';
  const s = String(raw);
  const normalized = s.includes('T') ? s : s.replace(' ', 'T') + (s.endsWith('Z') ? '' : 'Z');
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return s;
  try {
    return (
      new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(d) + ' WIB'
    );
  } catch {
    return s;
  }
}

export function getTodayWib(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function getCurrentMonthWib(): string {
  return getTodayWib().slice(0, 7);
}

export function isSafeHttpUrl(raw?: unknown): boolean {
  if (!raw) return false;
  const s = String(raw).trim();
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export const STATUS_LABELS: Record<string, string> = {
  active: 'Aktif',
  inactive: 'Nonaktif',
  planned: 'Terjadwal',
  ongoing: 'Berjalan',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
  pending: 'Menunggu',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  income: 'Pemasukan',
  expense: 'Pengeluaran',
  cash: 'Kas Tunai',
  bank: 'Rekening Bank',
  ewallet: 'E-Wallet',
  qris: 'QRIS',
  internal: 'Internal',
  pimpinan: 'Khusus Pimpinan',
  publik: 'Publik',
};

export function labelOf(val: unknown): string {
  const s = String(val ?? '');
  return STATUS_LABELS[s] ?? (s || '—');
}
