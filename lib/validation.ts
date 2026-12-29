import { z } from 'zod';
import { ASSIGNABLE_ROLES, type ManagedResource } from '@/lib/permissions';

const optStr = (max = 500) =>
  z.string().trim().max(max).optional().nullable().transform((v) => v ?? '');

const reqStr = (label: string, min = 1, max = 250) =>
  z.string().trim().min(min, `${label} wajib diisi.`).max(max, `${label} terlalu panjang.`);

const optDate = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Format tanggal harus YYYY-MM-DD')
  .transform((v) => v ?? '');

const reqDate = (label: string) =>
  z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, `${label} harus berformat YYYY-MM-DD`);

const optEmail = z
  .string()
  .trim()
  .max(150)
  .optional()
  .nullable()
  .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Format email tidak valid.')
  .transform((v) => v ?? '');

const optSafeUrl = z
  .string()
  .trim()
  .max(1000)
  .optional()
  .nullable()
  .refine((v) => {
    if (!v) return true;
    try {
      const u = new URL(v);
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'URL harus diawali http:// atau https://')
  .transform((v) => v ?? '');

const optImageSrc = z
  .string()
  .trim()
  .max(450000, 'Ukuran gambar terlalu besar (maksimal ~300KB).')
  .optional()
  .nullable()
  .refine((v) => {
    if (!v) return true;
    if (
      v.startsWith('data:image/jpeg;base64,') ||
      v.startsWith('data:image/png;base64,') ||
      v.startsWith('data:image/webp;base64,')
    ) {
      return true;
    }
    if (v.startsWith('/')) return true;
    try {
      const u = new URL(v);
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'URL gambar tidak valid.')
  .transform((v) => v ?? '');

const moneyOpt = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? 0 : Number(v)),
  z.number({ error: 'Nominal harus berupa angka.' }).min(0, 'Nominal tidak boleh negatif.')
);

const moneyPos = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? Number.NaN : Number(v)),
  z.number({ error: 'Nominal harus berupa angka.' }).positive('Nominal harus lebih dari 0.')
);

const intOpt = (fallback = 1) =>
  z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? fallback : Number(v)),
    z.number({ error: 'Harus berupa angka.' }).int('Harus bilangan bulat.').min(0, 'Tidak boleh negatif.')
  );

const signedIntOpt = (fallback = 0) =>
  z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? fallback : Number(v)),
    z.number({ error: 'Harus berupa angka.' }).int('Harus bilangan bulat.').min(-30).max(30)
  );

const boolBit = z.preprocess(
  (v) => (v === false || v === 0 || v === '0' ? 0 : 1),
  z.union([z.literal(0), z.literal(1)])
);

const financialAccountsSchema = z.object({
  name: reqStr('Nama akun kas', 2, 120),
  account_type: z.enum(['cash', 'bank', 'ewallet', 'qris']).default('cash'),
  bank_name: optStr(120),
  account_number: optStr(80),
  account_holder: optStr(120),
  opening_balance: moneyOpt,
  is_active: boolBit,
});

const transactionsSchema = z.object({
  transaction_date: reqDate('Tanggal transaksi'),
  account_id: z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? 1 : Number(v)),
    z.number({ error: 'Pilih akun kas yang valid.' }).int().positive('Pilih akun kas yang valid.')
  ),
  type: z.enum(['income', 'expense']),
  category: reqStr('Kategori', 2, 100),
  description: reqStr('Keterangan', 2, 1000),
  amount: moneyPos,
  payment_method: optStr(80),
  reference_no: optStr(100),
});

const committeeMembersSchema = z.object({
  full_name: reqStr('Nama lengkap', 2, 150),
  position: reqStr('Jabatan', 2, 120),
  bidang: optStr(100),
  phone: optStr(40),
  email: optEmail,
  photo_url: optImageSrc,
  sort_order: intOpt(1),
  is_public: boolBit,
  start_date: optDate,
  end_date: optDate,
  status: z.enum(['active', 'inactive']).default('active'),
});

const programsSchema = z.object({
  name: reqStr('Nama program', 2, 180),
  bidang: optStr(100),
  description: optStr(1500),
  budget_plan: moneyOpt,
  start_date: optDate,
  end_date: optDate,
  status: z.enum(['planned', 'ongoing', 'completed', 'cancelled']).default('planned'),
});

const activitiesSchema = z.object({
  title: reqStr('Nama kegiatan', 2, 180),
  activity_date: reqDate('Tanggal kegiatan'),
  location: optStr(150),
  coordinator: optStr(120),
  description: optStr(1500),
  status: z.enum(['planned', 'ongoing', 'completed', 'cancelled']).default('planned'),
});

const membersSchema = z.object({
  full_name: reqStr('Nama jamaah', 2, 150),
  phone: optStr(40),
  email: optEmail,
  address: optStr(500),
  joined_at: optDate,
  status: z.enum(['active', 'inactive']).default('active'),
});

const donorsSchema = z.object({
  full_name: reqStr('Nama donatur', 2, 150),
  phone: optStr(40),
  email: optEmail,
  notes: optStr(1000),
});

const socialAssistanceSchema = z.object({
  recipient_name: reqStr('Nama penerima', 2, 150),
  assistance_type: reqStr('Jenis bantuan', 2, 120),
  amount: moneyOpt,
  assistance_date: optDate,
  notes: optStr(1000),
  status: z.enum(['planned', 'ongoing', 'completed', 'cancelled']).default('planned'),
});

const assetsSchema = z.object({
  asset_name: reqStr('Nama aset', 2, 150),
  asset_code: z
    .string()
    .trim()
    .max(60)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  category: optStr(100),
  quantity: intOpt(1),
  condition: optStr(60),
  location: optStr(120),
  purchase_date: optDate,
  notes: optStr(1000),
});

const incomingLettersSchema = z.object({
  letter_number: optStr(100),
  sender: reqStr('Pengirim', 2, 180),
  subject: reqStr('Perihal', 2, 250),
  letter_date: optDate,
  received_date: optDate,
  notes: optStr(1000),
});

const outgoingLettersSchema = z.object({
  letter_number: optStr(100),
  recipient: reqStr('Penerima', 2, 180),
  subject: reqStr('Perihal', 2, 250),
  letter_date: optDate,
  notes: optStr(1000),
});

const meetingsSchema = z.object({
  title: reqStr('Judul rapat', 2, 180),
  meeting_date: reqDate('Tanggal rapat'),
  location: optStr(150),
  attendees: optStr(1500),
  minutes: optStr(4000),
  follow_up: optStr(1500),
});

const documentsSchema = z.object({
  title: reqStr('Judul dokumen', 2, 200),
  document_type: optStr(100),
  document_number: optStr(100),
  document_date: optDate,
  storage_url: optSafeUrl,
  visibility: z.enum(['internal', 'pimpinan', 'publik']).default('internal'),
  notes: optStr(1500),
});

export const resourceSchemas = {
  financial_accounts: financialAccountsSchema,
  transactions: transactionsSchema,
  committee_members: committeeMembersSchema,
  programs: programsSchema,
  activities: activitiesSchema,
  members: membersSchema,
  donors: donorsSchema,
  social_assistance: socialAssistanceSchema,
  assets: assetsSchema,
  incoming_letters: incomingLettersSchema,
  outgoing_letters: outgoingLettersSchema,
  meetings: meetingsSchema,
  documents: documentsSchema,
} as const;

const resourceUpdateSchemas: Record<ManagedResource, z.ZodType> = {
  financial_accounts: financialAccountsSchema.partial(),
  transactions: transactionsSchema.partial(),
  committee_members: committeeMembersSchema.partial(),
  programs: programsSchema.partial(),
  activities: activitiesSchema.partial(),
  members: membersSchema.partial(),
  donors: donorsSchema.partial(),
  social_assistance: socialAssistanceSchema.partial(),
  assets: assetsSchema.partial(),
  incoming_letters: incomingLettersSchema.partial(),
  outgoing_letters: outgoingLettersSchema.partial(),
  meetings: meetingsSchema.partial(),
  documents: documentsSchema.partial(),
};

export function parseResourceCreate(
  key: ManagedResource,
  raw: unknown
): { ok: true; data: Record<string, string | number | null> } | { ok: false; error: string } {
  const res = resourceSchemas[key].safeParse(raw);
  if (!res.success) return { ok: false, error: firstZodError(res.error) };
  return { ok: true, data: res.data as Record<string, string | number | null> };
}

export function parseResourceUpdate(
  key: ManagedResource,
  raw: Record<string, unknown>
): { ok: true; data: Record<string, string | number | null> } | { ok: false; error: string } {
  const res = resourceUpdateSchemas[key].safeParse(raw);
  if (!res.success) return { ok: false, error: firstZodError(res.error) };
  const parsedObj = res.data as Record<string, string | number | null | undefined>;
  const filtered: Record<string, string | number | null> = {};
  for (const field of Object.keys(parsedObj)) {
    if (Object.hasOwn(raw, field) && parsedObj[field] !== undefined) {
      filtered[field] = parsedObj[field] ?? null;
    }
  }
  return { ok: true, data: filtered };
}

export const setupAdminSchema = z.object({
  mosqueName: optStr(150),
  name: reqStr('Nama lengkap Super Admin', 2, 120),
  username: z
    .string()
    .trim()
    .min(3, 'Username minimal 3 karakter.')
    .max(80)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username hanya boleh huruf, angka, titik, garis bawah, atau strip.')
    .transform((v) => v.toLowerCase()),
  password: z.string().min(12, 'Password minimal 12 karakter.').max(200),
});

export const profileSchema = z.object({
  name: reqStr('Nama masjid', 2, 150),
  address: optStr(500),
  village: optStr(100),
  district: optStr(100),
  regency: optStr(100),
  province: optStr(100),
  phone: optStr(50),
  email: optEmail,
  vision: optStr(1000),
  mission: optStr(2000),
});

export const createUserSchema = z.object({
  name: reqStr('Nama', 2, 120),
  username: z
    .string()
    .trim()
    .min(3, 'Username minimal 3 karakter.')
    .max(80)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username hanya boleh huruf, angka, titik, garis bawah, atau strip.')
    .transform((v) => v.toLowerCase()),
  password: z.string().min(12, 'Password minimal 12 karakter.').max(200),
  role: z.enum(ASSIGNABLE_ROLES),
});

export const updateUserSchema = z.object({
  name: reqStr('Nama', 2, 120).optional(),
  role: z.enum(ASSIGNABLE_ROLES).optional(),
  is_active: z.union([z.literal(0), z.literal(1)]).optional(),
  password: z.string().min(12, 'Password baru minimal 12 karakter.').max(200).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Password saat ini wajib diisi.').max(200),
  newPassword: z.string().min(12, 'Password baru minimal 12 karakter.').max(200),
});

export const transactionDecisionSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  rejection_reason: optStr(500),
});

export function firstZodError(err: z.ZodError): string {
  return err.issues[0]?.message ?? 'Data tidak valid.';
}

export const publicUmkmSubmitSchema = z.object({
  category: reqStr('Kategori UMKM', 2, 60),
  title: reqStr('Judul iklan / usaha', 3, 120),
  subtitle: optStr(120),
  description: reqStr('Deskripsi iklan', 10, 1000),
  price_label: optStr(60),
  contact_name: reqStr('Nama pemilik usaha', 2, 100),
  contact_wa: z
    .string()
    .trim()
    .min(8, 'Nomor WhatsApp minimal 8 digit.')
    .max(30)
    .transform((v) => {
      const d = v.replace(/[^0-9]/g, '');
      if (d.startsWith('0')) return '62' + d.slice(1);
      if (d.startsWith('8')) return '62' + d;
      return d;
    }),
  image_url: optImageSrc,
});

export const internalAdSchema = z.object({
  ad_group: z.enum(['program', 'umkm']),
  category: reqStr('Kategori', 2, 60),
  title: reqStr('Judul poster', 2, 140),
  subtitle: optStr(140),
  description: reqStr('Deskripsi', 5, 1500),
  price_label: optStr(80),
  contact_name: optStr(100),
  contact_wa: optStr(30).transform((v) => {
    const d = v.replace(/[^0-9]/g, '');
    if (!d) return '';
    if (d.startsWith('0')) return '62' + d.slice(1);
    if (d.startsWith('8')) return '62' + d;
    return d;
  }),
  image_url: optImageSrc,
  badge_label: optStr(40),
  cta_url: optSafeUrl,
  status: z.enum(['pending', 'approved', 'rejected']).default('approved'),
  sort_order: intOpt(1),
  is_jumat_berkah: boolBit,
  jb_target_porsi: intOpt(0),
  jb_terkumpul_porsi: intOpt(0),
  auto_post_ig: boolBit,
});

export const publicCommentSchema = z.object({
  ad_id: z.preprocess((v) => Number(v), z.number({ error: 'Iklan tidak valid.' }).int().positive('Iklan tidak valid.')),
  author_name: reqStr('Nama pengirim', 2, 80),
  message: reqStr('Isi komentar', 2, 500),
});

export const fridayScheduleSchema = z.object({
  friday_date: reqDate('Tanggal Jumat'),
  khatib: reqStr('Nama Khatib', 2, 140),
  imam: optStr(140),
  muadzin: optStr(140),
  bilal: optStr(140),
  theme: optStr(200),
  notes: optStr(500),
});

export const kajianRutinSchema = z.object({
  title: reqStr('Nama kajian / ngaji', 2, 160),
  ustadz: reqStr('Nama Ustadz / Pengajar', 2, 140),
  day_of_week: z.enum(['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Ahad']),
  time_label: reqStr('Jam / Waktu', 2, 80),
  location: optStr(140),
  audience: optStr(80),
  description: optStr(800),
  auto_post_ig: boolBit,
  is_active: boolBit,
});

export const irmaMemberSchema = z.object({
  full_name: reqStr('Nama lengkap pengurus IRMA', 2, 150),
  position: reqStr('Jabatan IRMA', 2, 120),
  bidang: optStr(100),
  phone: optStr(40),
  instagram: optStr(80),
  photo_url: optImageSrc,
  sort_order: intOpt(1),
  status: z.enum(['active', 'inactive']).default('active'),
});

export const irmaProgramSchema = z.object({
  title: reqStr('Nama program IRMA', 2, 160),
  schedule_label: optStr(100),
  category: optStr(80),
  description: optStr(1000),
  status: z.enum(['planned', 'ongoing', 'completed', 'cancelled']).default('ongoing'),
  sort_order: intOpt(1),
});

export const publicSettingsSchema = z.object({
  portal_title: reqStr('Judul website', 2, 120),
  portal_subtitle: optStr(160),
  show_kas_public: boolBit,
  allow_umkm_submit: boolBit,
  allow_comments: boolBit,
  prayer_city_id: optStr(20),
  prayer_city: optStr(100),
  prayer_offset_min: signedIntOpt(0),
  infaq_bank: optStr(100),
  infaq_rekening: optStr(80),
  infaq_atas_nama: optStr(120),
  qris_url: optImageSrc,
  ig_handle: optStr(80),
  ig_auto_sholat: boolBit,
  ig_auto_kajian: boolBit,
  ig_auto_program: boolBit,
  ig_auto_umkm: boolBit,
  irma_name: optStr(120),
  irma_tagline: optStr(180),
  irma_instagram_url: optSafeUrl,
  irma_whatsapp_url: optSafeUrl,
});
