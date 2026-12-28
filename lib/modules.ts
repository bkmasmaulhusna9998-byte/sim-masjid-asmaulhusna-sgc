import type { ManagedResource } from '@/lib/permissions';

export type FieldType =
  | 'text'
  | 'textarea'
  | 'date'
  | 'number'
  | 'currency'
  | 'email'
  | 'url'
  | 'select'
  | 'account';

export type FieldDef = {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  hideInCreate?: boolean;
  hideInEdit?: boolean;
  hideInTable?: boolean;
  options?: readonly { value: string; label: string }[];
  placeholder?: string;
};

export type ModuleDef = {
  key: ManagedResource;
  title: string;
  shortTitle: string;
  group: 'Keuangan' | 'Organisasi' | 'Jamaah & Sosial' | 'Kesekretariatan';
  description: string;
  fields: readonly FieldDef[];
};

const GENERAL_STATUS = [
  { value: 'active', label: 'Aktif' },
  { value: 'inactive', label: 'Nonaktif' },
] as const;

const PROGRAM_STATUS = [
  { value: 'planned', label: 'Terjadwal' },
  { value: 'ongoing', label: 'Berjalan' },
  { value: 'completed', label: 'Selesai' },
  { value: 'cancelled', label: 'Dibatalkan' },
] as const;

export const modules: readonly ModuleDef[] = [
  {
    key: 'financial_accounts',
    title: 'Akun Kas & Rekening',
    shortTitle: 'Akun Kas',
    group: 'Keuangan',
    description: 'Kelola dompet kas tunai, rekening bank, e-wallet, dan QRIS masjid beserta saldo awalnya.',
    fields: [
      { key: 'name', label: 'Nama Akun Kas', type: 'text', required: true, placeholder: 'Mis: Rekening BSI Masjid' },
      {
        key: 'account_type',
        label: 'Jenis Akun',
        type: 'select',
        required: true,
        options: [
          { value: 'cash', label: 'Kas Tunai' },
          { value: 'bank', label: 'Rekening Bank' },
          { value: 'ewallet', label: 'E-Wallet' },
          { value: 'qris', label: 'QRIS' },
        ],
      },
      { key: 'bank_name', label: 'Nama Bank / Penyedia', type: 'text', placeholder: 'BSI / Mandiri / Tunai' },
      { key: 'account_number', label: 'No. Rekening', type: 'text', placeholder: 'Opsional' },
      { key: 'account_holder', label: 'Atas Nama', type: 'text', placeholder: 'BKM Asmaul Husna' },
      { key: 'opening_balance', label: 'Saldo Awal (Rp)', type: 'currency', placeholder: '0' },
      {
        key: 'is_active',
        label: 'Status Akun',
        type: 'select',
        options: [
          { value: '1', label: 'Aktif' },
          { value: '0', label: 'Nonaktif' },
        ],
      },
    ],
  },
  {
    key: 'transactions',
    title: 'Transaksi Keuangan',
    shortTitle: 'Keuangan',
    group: 'Keuangan',
    description: 'Pemasukan & pengeluaran masjid dengan alur persetujuan Ketua / Super Admin sebelum masuk saldo terverifikasi.',
    fields: [
      { key: 'transaction_date', label: 'Tanggal', type: 'date', required: true },
      { key: 'account_id', label: 'Akun Kas / Rekening', type: 'account', required: true },
      {
        key: 'type',
        label: 'Jenis Transaksi',
        type: 'select',
        required: true,
        options: [
          { value: 'income', label: 'Pemasukan' },
          { value: 'expense', label: 'Pengeluaran' },
        ],
      },
      { key: 'category', label: 'Kategori', type: 'text', required: true, placeholder: 'Mis: Infaq Jumat, Listrik, Renovasi' },
      { key: 'description', label: 'Keterangan', type: 'textarea', required: true, placeholder: 'Rincian transaksi...' },
      { key: 'amount', label: 'Nominal (Rp)', type: 'currency', required: true },
      {
        key: 'payment_method',
        label: 'Metode Bayar',
        type: 'select',
        options: [
          { value: 'Tunai', label: 'Tunai' },
          { value: 'Transfer Bank', label: 'Transfer Bank' },
          { value: 'QRIS', label: 'QRIS' },
          { value: 'Lainnya', label: 'Lainnya' },
        ],
      },
      { key: 'reference_no', label: 'No. Bukti / Kwitansi', type: 'text', placeholder: 'Opsional' },
      {
        key: 'status',
        label: 'Status',
        type: 'select',
        hideInCreate: true,
        hideInEdit: true,
        options: [
          { value: 'pending', label: 'Menunggu' },
          { value: 'approved', label: 'Disetujui' },
          { value: 'rejected', label: 'Ditolak' },
        ],
      },
      { key: 'rejection_reason', label: 'Alasan Penolakan', type: 'text', hideInCreate: true, hideInEdit: true },
    ],
  },
  {
    key: 'committee_members',
    title: 'Pengurus BKM',
    shortTitle: 'Pengurus',
    group: 'Organisasi',
    description: 'Struktur pengurus masjid, jabatan, kontak, dan masa bakti.',
    fields: [
      { key: 'full_name', label: 'Nama Lengkap', type: 'text', required: true },
      { key: 'position', label: 'Jabatan', type: 'text', required: true, placeholder: 'Mis: Ketua / Bidang Ibadah' },
      { key: 'phone', label: 'Telepon / WA', type: 'text', placeholder: '0812...' },
      { key: 'email', label: 'Email', type: 'email', hideInTable: true },
      { key: 'start_date', label: 'Mulai Menjabat', type: 'date' },
      { key: 'end_date', label: 'Akhir Menjabat', type: 'date' },
      { key: 'status', label: 'Status', type: 'select', options: GENERAL_STATUS },
    ],
  },
  {
    key: 'programs',
    title: 'Program Kerja',
    shortTitle: 'Program Kerja',
    group: 'Organisasi',
    description: 'Rencana program kerja, bidang pelaksana, rencana anggaran (RAB), dan status.',
    fields: [
      { key: 'name', label: 'Nama Program', type: 'text', required: true },
      { key: 'bidang', label: 'Bidang', type: 'text', placeholder: 'Idarah / Imarah / Riayah' },
      { key: 'description', label: 'Deskripsi', type: 'textarea', hideInTable: true },
      { key: 'budget_plan', label: 'Rencana Anggaran (Rp)', type: 'currency', placeholder: '0' },
      { key: 'start_date', label: 'Tanggal Mulai', type: 'date' },
      { key: 'end_date', label: 'Tanggal Selesai', type: 'date' },
      { key: 'status', label: 'Status', type: 'select', options: PROGRAM_STATUS },
    ],
  },
  {
    key: 'activities',
    title: 'Kegiatan Masjid',
    shortTitle: 'Kegiatan',
    group: 'Organisasi',
    description: 'Jadwal kajian, PHBI, rapat warga, kerja bakti, dan agenda masjid lainnya.',
    fields: [
      { key: 'title', label: 'Nama Kegiatan', type: 'text', required: true },
      { key: 'activity_date', label: 'Tanggal', type: 'date', required: true },
      { key: 'location', label: 'Lokasi', type: 'text', placeholder: 'Ruang Utama Masjid' },
      { key: 'coordinator', label: 'Koordinator', type: 'text' },
      { key: 'description', label: 'Deskripsi', type: 'textarea', hideInTable: true },
      { key: 'status', label: 'Status', type: 'select', options: PROGRAM_STATUS },
    ],
  },
  {
    key: 'members',
    title: 'Data Jamaah',
    shortTitle: 'Jamaah',
    group: 'Jamaah & Sosial',
    description: 'Direktori jamaah dengan perlindungan hak akses terbatas (PII).',
    fields: [
      { key: 'full_name', label: 'Nama Lengkap', type: 'text', required: true },
      { key: 'phone', label: 'Telepon / WA', type: 'text' },
      { key: 'email', label: 'Email', type: 'email', hideInTable: true },
      { key: 'address', label: 'Alamat', type: 'textarea' },
      { key: 'joined_at', label: 'Tanggal Terdaftar', type: 'date' },
      { key: 'status', label: 'Status', type: 'select', options: GENERAL_STATUS },
    ],
  },
  {
    key: 'donors',
    title: 'Donatur',
    shortTitle: 'Donatur',
    group: 'Jamaah & Sosial',
    description: 'Daftar donatur tetap maupun insidental (akses terbatas).',
    fields: [
      { key: 'full_name', label: 'Nama Donatur', type: 'text', required: true },
      { key: 'phone', label: 'Telepon / WA', type: 'text' },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'notes', label: 'Catatan', type: 'textarea' },
    ],
  },
  {
    key: 'social_assistance',
    title: 'Bantuan Sosial',
    shortTitle: 'Bansos',
    group: 'Jamaah & Sosial',
    description: 'Pencatatan penyaluran santunan yatim, dhuafa, zakat, dan bantuan warga.',
    fields: [
      { key: 'recipient_name', label: 'Nama Penerima', type: 'text', required: true },
      { key: 'assistance_type', label: 'Jenis Bantuan', type: 'text', required: true, placeholder: 'Santunan Yatim / Sembako / Zakat' },
      { key: 'amount', label: 'Nominal (Rp)', type: 'currency' },
      { key: 'assistance_date', label: 'Tanggal Penyaluran', type: 'date' },
      { key: 'notes', label: 'Catatan', type: 'textarea', hideInTable: true },
      { key: 'status', label: 'Status', type: 'select', options: PROGRAM_STATUS },
    ],
  },
  {
    key: 'assets',
    title: 'Inventaris & Aset',
    shortTitle: 'Inventaris',
    group: 'Jamaah & Sosial',
    description: 'Pendataan barang, fasilitas ibadah, sound system, dan perlengkapan masjid.',
    fields: [
      { key: 'asset_name', label: 'Nama Aset', type: 'text', required: true },
      { key: 'asset_code', label: 'Kode Aset', type: 'text', placeholder: 'Mis: INV-001 (unik)' },
      { key: 'category', label: 'Kategori', type: 'text', placeholder: 'Elektronik / Perlengkapan Ibadah' },
      { key: 'quantity', label: 'Jumlah', type: 'number' },
      {
        key: 'condition',
        label: 'Kondisi',
        type: 'select',
        options: [
          { value: 'Baik', label: 'Baik' },
          { value: 'Perlu Perbaikan', label: 'Perlu Perbaikan' },
          { value: 'Rusak', label: 'Rusak' },
        ],
      },
      { key: 'location', label: 'Lokasi', type: 'text' },
      { key: 'purchase_date', label: 'Tgl Perolehan', type: 'date', hideInTable: true },
      { key: 'notes', label: 'Catatan', type: 'textarea', hideInTable: true },
    ],
  },
  {
    key: 'incoming_letters',
    title: 'Surat Masuk',
    shortTitle: 'Surat Masuk',
    group: 'Kesekretariatan',
    description: 'Agenda pencatatan surat yang diterima pengurus masjid.',
    fields: [
      { key: 'letter_number', label: 'Nomor Surat', type: 'text' },
      { key: 'sender', label: 'Pengirim', type: 'text', required: true },
      { key: 'subject', label: 'Perihal', type: 'text', required: true },
      { key: 'letter_date', label: 'Tanggal Surat', type: 'date' },
      { key: 'received_date', label: 'Tanggal Diterima', type: 'date' },
      { key: 'notes', label: 'Disposisi / Catatan', type: 'textarea', hideInTable: true },
    ],
  },
  {
    key: 'outgoing_letters',
    title: 'Surat Keluar',
    shortTitle: 'Surat Keluar',
    group: 'Kesekretariatan',
    description: 'Agenda surat resmi yang diterbitkan oleh BKM.',
    fields: [
      { key: 'letter_number', label: 'Nomor Surat', type: 'text' },
      { key: 'recipient', label: 'Penerima', type: 'text', required: true },
      { key: 'subject', label: 'Perihal', type: 'text', required: true },
      { key: 'letter_date', label: 'Tanggal Surat', type: 'date' },
      { key: 'notes', label: 'Catatan', type: 'textarea', hideInTable: true },
    ],
  },
  {
    key: 'meetings',
    title: 'Rapat & Notulen',
    shortTitle: 'Rapat & Notulen',
    group: 'Kesekretariatan',
    description: 'Agenda rapat pengurus, daftar hadir, keputusan, dan tindak lanjut.',
    fields: [
      { key: 'title', label: 'Judul Rapat', type: 'text', required: true },
      { key: 'meeting_date', label: 'Tanggal Rapat', type: 'date', required: true },
      { key: 'location', label: 'Lokasi', type: 'text' },
      { key: 'attendees', label: 'Peserta', type: 'textarea', hideInTable: true },
      { key: 'minutes', label: 'Notulen / Keputusan', type: 'textarea', hideInTable: true },
      { key: 'follow_up', label: 'Tindak Lanjut', type: 'textarea', hideInTable: true },
    ],
  },
  {
    key: 'documents',
    title: 'Arsip Dokumen',
    shortTitle: 'Arsip Dokumen',
    group: 'Kesekretariatan',
    description: 'Metadata dokumen penting & tautan penyimpanan aman (SK, AD/ART, proposal, sertifikat).',
    fields: [
      { key: 'title', label: 'Judul Dokumen', type: 'text', required: true },
      { key: 'document_type', label: 'Jenis', type: 'text', placeholder: 'SK / AD-ART / Proposal / Laporan' },
      { key: 'document_number', label: 'Nomor Dokumen', type: 'text' },
      { key: 'document_date', label: 'Tanggal Dokumen', type: 'date' },
      { key: 'storage_url', label: 'URL Penyimpanan (http/https)', type: 'url', placeholder: 'https://drive.google.com/...' },
      {
        key: 'visibility',
        label: 'Visibilitas',
        type: 'select',
        options: [
          { value: 'internal', label: 'Internal' },
          { value: 'pimpinan', label: 'Khusus Pimpinan' },
          { value: 'publik', label: 'Publik' },
        ],
      },
      { key: 'notes', label: 'Catatan', type: 'textarea', hideInTable: true },
    ],
  },
];

export function getModule(key: string): ModuleDef | undefined {
  return modules.find((m) => m.key === key);
}
