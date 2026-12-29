import { createClient, type InValue } from '@libsql/client';

type DbClient = ReturnType<typeof createClient>;
let client: DbClient | undefined;
let initPromise: Promise<void> | null = null;
const TARGET_SCHEMA_VERSION = 232;

function getClient(): DbClient {
  const url = process.env.TURSO_DATABASE_URL?.trim();
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim() || undefined;
  if (!url) throw new Error('TURSO_DATABASE_URL belum diatur pada Environment Variables Vercel.');
  if (url.startsWith('libsql://') && !authToken) {
    throw new Error('TURSO_AUTH_TOKEN belum diatur pada Environment Variables Vercel.');
  }
  client ??= createClient({ url, authToken });
  return client;
}

export type SqlArgs = InValue[];

export const db = new Proxy({} as DbClient, {
  get(_target, property) {
    const instance = getClient();
    const value = Reflect.get(instance, property, instance);
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});

const TABLE_STATEMENTS: readonly string[] = [
  "PRAGMA foreign_keys = ON",
  "CREATE TABLE IF NOT EXISTS users (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  name TEXT NOT NULL,\n  username TEXT NOT NULL UNIQUE,\n  password_hash TEXT NOT NULL,\n  role TEXT NOT NULL DEFAULT 'operator' CHECK(role IN ('super_admin','ketua','wakil_ketua','sekretaris','bendahara','koordinator','operator','pengawas')),\n  is_active INTEGER NOT NULL DEFAULT 1,\n  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,\n  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS mosque_profile (\n  id INTEGER PRIMARY KEY CHECK(id=1),\n  name TEXT NOT NULL DEFAULT 'BKM ASMAULHUSNA',\n  address TEXT DEFAULT '',\n  village TEXT DEFAULT '',\n  district TEXT DEFAULT '',\n  regency TEXT DEFAULT '',\n  province TEXT DEFAULT '',\n  phone TEXT DEFAULT '',\n  email TEXT DEFAULT '',\n  vision TEXT DEFAULT '',\n  mission TEXT DEFAULT '',\n  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS committee_members (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  full_name TEXT NOT NULL,\n  position TEXT NOT NULL,\n  phone TEXT DEFAULT '',\n  email TEXT DEFAULT '',\n  start_date TEXT DEFAULT '',\n  end_date TEXT DEFAULT '',\n  status TEXT DEFAULT 'active',\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS financial_accounts (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  name TEXT NOT NULL UNIQUE,\n  account_type TEXT NOT NULL DEFAULT 'cash' CHECK(account_type IN ('cash','bank','ewallet','qris')),\n  bank_name TEXT DEFAULT '',\n  account_number TEXT DEFAULT '',\n  account_holder TEXT DEFAULT '',\n  opening_balance REAL NOT NULL DEFAULT 0,\n  is_active INTEGER NOT NULL DEFAULT 1,\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS transactions (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  transaction_date TEXT NOT NULL,\n  account_id INTEGER DEFAULT 1,\n  type TEXT NOT NULL CHECK(type IN ('income','expense')),\n  category TEXT NOT NULL,\n  description TEXT NOT NULL,\n  amount REAL NOT NULL CHECK(amount > 0),\n  payment_method TEXT DEFAULT 'Tunai',\n  reference_no TEXT DEFAULT '',\n  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),\n  rejection_reason TEXT DEFAULT '',\n  created_by INTEGER,\n  approved_by INTEGER,\n  approved_at TEXT DEFAULT '',\n  updated_by INTEGER,\n  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP,\n  FOREIGN KEY(account_id) REFERENCES financial_accounts(id),\n  FOREIGN KEY(created_by) REFERENCES users(id),\n  FOREIGN KEY(approved_by) REFERENCES users(id),\n  FOREIGN KEY(updated_by) REFERENCES users(id)\n)",
  "CREATE TABLE IF NOT EXISTS programs (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  name TEXT NOT NULL,\n  bidang TEXT DEFAULT '',\n  description TEXT DEFAULT '',\n  start_date TEXT DEFAULT '',\n  end_date TEXT DEFAULT '',\n  budget_plan REAL DEFAULT 0,\n  status TEXT DEFAULT 'planned',\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS activities (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  title TEXT NOT NULL,\n  activity_date TEXT NOT NULL,\n  location TEXT DEFAULT '',\n  coordinator TEXT DEFAULT '',\n  description TEXT DEFAULT '',\n  status TEXT DEFAULT 'planned',\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS members (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  full_name TEXT NOT NULL,\n  phone TEXT DEFAULT '',\n  email TEXT DEFAULT '',\n  address TEXT DEFAULT '',\n  joined_at TEXT DEFAULT '',\n  status TEXT DEFAULT 'active',\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS donors (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  full_name TEXT NOT NULL,\n  phone TEXT DEFAULT '',\n  email TEXT DEFAULT '',\n  notes TEXT DEFAULT '',\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS social_assistance (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  recipient_name TEXT NOT NULL,\n  assistance_type TEXT NOT NULL,\n  amount REAL DEFAULT 0,\n  assistance_date TEXT DEFAULT '',\n  notes TEXT DEFAULT '',\n  status TEXT DEFAULT 'planned',\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS assets (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  asset_name TEXT NOT NULL,\n  asset_code TEXT UNIQUE,\n  category TEXT DEFAULT '',\n  quantity INTEGER DEFAULT 1,\n  condition TEXT DEFAULT 'Baik',\n  location TEXT DEFAULT '',\n  purchase_date TEXT DEFAULT '',\n  notes TEXT DEFAULT '',\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS incoming_letters (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  letter_number TEXT DEFAULT '',\n  sender TEXT NOT NULL,\n  subject TEXT NOT NULL,\n  letter_date TEXT DEFAULT '',\n  received_date TEXT DEFAULT '',\n  notes TEXT DEFAULT '',\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS outgoing_letters (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  letter_number TEXT DEFAULT '',\n  recipient TEXT NOT NULL,\n  subject TEXT NOT NULL,\n  letter_date TEXT DEFAULT '',\n  notes TEXT DEFAULT '',\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS meetings (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  title TEXT NOT NULL,\n  meeting_date TEXT NOT NULL,\n  location TEXT DEFAULT '',\n  attendees TEXT DEFAULT '',\n  minutes TEXT DEFAULT '',\n  follow_up TEXT DEFAULT '',\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS documents (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  title TEXT NOT NULL,\n  document_type TEXT DEFAULT '',\n  document_number TEXT DEFAULT '',\n  document_date TEXT DEFAULT '',\n  storage_url TEXT DEFAULT '',\n  visibility TEXT DEFAULT 'internal' CHECK(visibility IN ('internal','pimpinan','publik')),\n  notes TEXT DEFAULT '',\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS backup_logs (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  exported_by INTEGER,\n  format TEXT NOT NULL CHECK(format IN ('json','sql','xlsx_report')),\n  table_count INTEGER DEFAULT 0,\n  row_count INTEGER DEFAULT 0,\n  notes TEXT DEFAULT '',\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP,\n  FOREIGN KEY(exported_by) REFERENCES users(id)\n)",
  "CREATE TABLE IF NOT EXISTS audit_logs (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  user_id INTEGER,\n  action TEXT NOT NULL,\n  resource TEXT DEFAULT '',\n  record_id INTEGER,\n  details TEXT DEFAULT '',\n  ip_address TEXT DEFAULT '',\n  user_agent TEXT DEFAULT '',\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP,\n  FOREIGN KEY(user_id) REFERENCES users(id)\n)",
  "CREATE TABLE IF NOT EXISTS login_attempts (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  username TEXT NOT NULL,\n  ip_address TEXT DEFAULT '',\n  succeeded INTEGER NOT NULL DEFAULT 0,\n  attempted_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS public_ads (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  ad_group TEXT NOT NULL CHECK(ad_group IN ('program','umkm')),\n  category TEXT NOT NULL DEFAULT 'Umum',\n  title TEXT NOT NULL,\n  subtitle TEXT DEFAULT '',\n  description TEXT NOT NULL,\n  price_label TEXT DEFAULT '',\n  contact_name TEXT DEFAULT '',\n  contact_wa TEXT DEFAULT '',\n  image_url TEXT DEFAULT '',\n  badge_label TEXT DEFAULT '',\n  cta_url TEXT DEFAULT '',\n  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),\n  sort_order INTEGER NOT NULL DEFAULT 1,\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP,\n  updated_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS public_ad_comments (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  ad_id INTEGER NOT NULL,\n  author_name TEXT NOT NULL,\n  message TEXT NOT NULL,\n  is_official INTEGER NOT NULL DEFAULT 0,\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP,\n  FOREIGN KEY(ad_id) REFERENCES public_ads(id) ON DELETE CASCADE\n)",
  "CREATE TABLE IF NOT EXISTS public_requests (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  ticket_code TEXT NOT NULL UNIQUE,\n  request_type TEXT NOT NULL CHECK(request_type IN ('layanan','aspirasi')),\n  category TEXT NOT NULL DEFAULT 'Umum',\n  requester_name TEXT NOT NULL,\n  requester_phone TEXT DEFAULT '',\n  subject TEXT NOT NULL,\n  message TEXT NOT NULL,\n  status TEXT NOT NULL DEFAULT 'menunggu' CHECK(status IN ('menunggu','diproses','selesai','ditolak')),\n  admin_reply TEXT DEFAULT '',\n  handled_by INTEGER,\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP,\n  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,\n  FOREIGN KEY(handled_by) REFERENCES users(id)\n)",
  "CREATE TABLE IF NOT EXISTS public_settings (\n  id INTEGER PRIMARY KEY CHECK(id=1),\n  portal_title TEXT NOT NULL DEFAULT 'MASJID ASMAUL HUSNA',\n  portal_subtitle TEXT DEFAULT 'Portal Warga & Informasi Resmi Masjid',\n  show_kas_public INTEGER NOT NULL DEFAULT 1,\n  allow_umkm_submit INTEGER NOT NULL DEFAULT 1,\n  allow_service_submit INTEGER NOT NULL DEFAULT 1,\n  allow_comments INTEGER NOT NULL DEFAULT 1,\n  prayer_city TEXT DEFAULT 'Subang, Jawa Barat',\n  subuh TEXT DEFAULT '04:22',\n  dzuhur TEXT DEFAULT '11:55',\n  ashar TEXT DEFAULT '15:18',\n  maghrib TEXT DEFAULT '18:04',\n  isya TEXT DEFAULT '19:19',\n  khatib_jumat TEXT DEFAULT 'Ustadz H. Ahmad Fauzi, Lc.',\n  imam_jumat TEXT DEFAULT 'Ustadz Abdul Rojak',\n  infaq_bank TEXT DEFAULT 'Bank Syariah Indonesia (BSI)',\n  infaq_rekening TEXT DEFAULT '7123456789',\n  infaq_atas_nama TEXT DEFAULT 'BKM Masjid Asmaul Husna',\n  qris_url TEXT DEFAULT '',\n  updated_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS prayer_cache (\n  date_str TEXT PRIMARY KEY,\n  city_id TEXT NOT NULL DEFAULT '1217',\n  city_name TEXT NOT NULL DEFAULT 'Kab. Subang',\n  imsak TEXT DEFAULT '04:12',\n  subuh TEXT NOT NULL DEFAULT '04:22',\n  terbit TEXT DEFAULT '05:40',\n  dhuha TEXT DEFAULT '06:08',\n  dzuhur TEXT NOT NULL DEFAULT '11:55',\n  ashar TEXT NOT NULL DEFAULT '15:18',\n  maghrib TEXT NOT NULL DEFAULT '18:04',\n  isya TEXT NOT NULL DEFAULT '19:19',\n  source TEXT DEFAULT 'kemenag',\n  updated_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS friday_schedules (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  friday_date TEXT NOT NULL,\n  khatib TEXT NOT NULL,\n  imam TEXT DEFAULT '',\n  muadzin TEXT DEFAULT '',\n  bilal TEXT DEFAULT '',\n  theme TEXT DEFAULT '',\n  notes TEXT DEFAULT '',\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS kajian_rutin (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  title TEXT NOT NULL,\n  ustadz TEXT NOT NULL,\n  day_of_week TEXT NOT NULL DEFAULT 'Ahad',\n  time_label TEXT NOT NULL DEFAULT 'Ba''da Subuh',\n  location TEXT DEFAULT 'Ruang Utama Masjid',\n  audience TEXT DEFAULT 'Umum',\n  description TEXT DEFAULT '',\n  auto_post_ig INTEGER NOT NULL DEFAULT 1,\n  is_active INTEGER NOT NULL DEFAULT 1,\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS irma_members (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  full_name TEXT NOT NULL,\n  position TEXT NOT NULL,\n  bidang TEXT DEFAULT '',\n  phone TEXT DEFAULT '',\n  instagram TEXT DEFAULT '',\n  photo_url TEXT DEFAULT '',\n  sort_order INTEGER NOT NULL DEFAULT 1,\n  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS irma_programs (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  title TEXT NOT NULL,\n  schedule_label TEXT DEFAULT '',\n  category TEXT DEFAULT 'Kegiatan Pemuda',\n  description TEXT DEFAULT '',\n  status TEXT NOT NULL DEFAULT 'ongoing' CHECK(status IN ('planned','ongoing','completed','cancelled')),\n  sort_order INTEGER NOT NULL DEFAULT 1,\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS ig_post_logs (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  post_type TEXT NOT NULL CHECK(post_type IN ('sholat','kajian','program','umkm')),\n  ref_id INTEGER,\n  target_date TEXT DEFAULT '',\n  design_day INTEGER DEFAULT 1,\n  image_url TEXT DEFAULT '',\n  caption TEXT DEFAULT '',\n  status TEXT NOT NULL DEFAULT 'manual' CHECK(status IN ('published','failed','skipped','manual')),\n  ig_media_id TEXT DEFAULT '',\n  error_message TEXT DEFAULT '',\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n)",
  "CREATE TABLE IF NOT EXISTS app_meta (\n  id INTEGER PRIMARY KEY CHECK(id=1),\n  schema_version INTEGER NOT NULL DEFAULT 23,\n  updated_at TEXT DEFAULT CURRENT_TIMESTAMP\n)"
];

const UPGRADE_ALTERS: readonly string[] = [
  "ALTER TABLE financial_accounts ADD COLUMN bank_name TEXT DEFAULT ''",
  "ALTER TABLE financial_accounts ADD COLUMN account_number TEXT DEFAULT ''",
  "ALTER TABLE financial_accounts ADD COLUMN account_holder TEXT DEFAULT ''",
  "ALTER TABLE financial_accounts ADD COLUMN created_at TEXT DEFAULT CURRENT_TIMESTAMP",
  "ALTER TABLE transactions ADD COLUMN account_id INTEGER DEFAULT 1",
  "ALTER TABLE transactions ADD COLUMN reference_no TEXT DEFAULT ''",
  "ALTER TABLE transactions ADD COLUMN rejection_reason TEXT DEFAULT ''",
  "ALTER TABLE transactions ADD COLUMN updated_by INTEGER",
  "ALTER TABLE transactions ADD COLUMN updated_at TEXT DEFAULT CURRENT_TIMESTAMP",
  "ALTER TABLE programs ADD COLUMN budget_plan REAL DEFAULT 0",
  "ALTER TABLE documents ADD COLUMN visibility TEXT DEFAULT 'internal'",
  "ALTER TABLE committee_members ADD COLUMN photo_url TEXT DEFAULT ''",
  "ALTER TABLE committee_members ADD COLUMN bidang TEXT DEFAULT ''",
  "ALTER TABLE committee_members ADD COLUMN sort_order INTEGER DEFAULT 1",
  "ALTER TABLE committee_members ADD COLUMN is_public INTEGER DEFAULT 1",
  "ALTER TABLE public_ads ADD COLUMN is_jumat_berkah INTEGER DEFAULT 0",
  "ALTER TABLE public_ads ADD COLUMN jb_target_porsi INTEGER DEFAULT 0",
  "ALTER TABLE public_ads ADD COLUMN jb_terkumpul_porsi INTEGER DEFAULT 0",
  "ALTER TABLE public_ads ADD COLUMN auto_post_ig INTEGER DEFAULT 1",
  "ALTER TABLE public_settings ADD COLUMN prayer_city_id TEXT DEFAULT '1217'",
  "ALTER TABLE public_settings ADD COLUMN prayer_lat REAL DEFAULT -6.5715",
  "ALTER TABLE public_settings ADD COLUMN prayer_lng REAL DEFAULT 107.7587",
  "ALTER TABLE public_settings ADD COLUMN prayer_offset_min INTEGER DEFAULT 0",
  "ALTER TABLE public_settings ADD COLUMN ig_handle TEXT DEFAULT '@masjidasmaulhusna'",
  "ALTER TABLE public_settings ADD COLUMN ig_auto_sholat INTEGER DEFAULT 1",
  "ALTER TABLE public_settings ADD COLUMN ig_auto_kajian INTEGER DEFAULT 1",
  "ALTER TABLE public_settings ADD COLUMN ig_auto_program INTEGER DEFAULT 1",
  "ALTER TABLE public_settings ADD COLUMN ig_auto_umkm INTEGER DEFAULT 1",
  "ALTER TABLE public_settings ADD COLUMN irma_name TEXT DEFAULT 'IRMA ASMAUL HUSNA'",
  "ALTER TABLE public_settings ADD COLUMN irma_tagline TEXT DEFAULT 'Ikatan Remaja Masjid Asmaul Husna'",
  "ALTER TABLE public_settings ADD COLUMN irma_instagram_url TEXT DEFAULT ''",
  "ALTER TABLE public_settings ADD COLUMN irma_whatsapp_url TEXT DEFAULT ''",
];

const INDEX_AND_SEED_STATEMENTS: readonly string[] = [
  "CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(transaction_date)",
  "CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(status)",
  "CREATE INDEX IF NOT EXISTS idx_transactions_account ON transactions(account_id)",
  "CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at)",
  "CREATE INDEX IF NOT EXISTS idx_audit_resource ON audit_logs(resource)",
  "CREATE INDEX IF NOT EXISTS idx_login_username ON login_attempts(username, attempted_at)",
  "CREATE INDEX IF NOT EXISTS idx_backup_created ON backup_logs(created_at)",
  "INSERT OR IGNORE INTO mosque_profile(id, name) VALUES (1, 'BKM ASMAULHUSNA')",
  "INSERT OR IGNORE INTO financial_accounts(id, name, account_type, opening_balance, is_active) VALUES (1, 'Kas Utama', 'cash', 0, 1)",
  "CREATE INDEX IF NOT EXISTS idx_public_ads_group_status ON public_ads(ad_group, status)",
  "CREATE INDEX IF NOT EXISTS idx_public_comments_ad ON public_ad_comments(ad_id)",
  "CREATE INDEX IF NOT EXISTS idx_public_requests_ticket ON public_requests(ticket_code)",
  "CREATE INDEX IF NOT EXISTS idx_public_requests_status ON public_requests(status)",
  "INSERT OR IGNORE INTO public_settings(id, portal_title) VALUES (1, 'MASJID ASMAUL HUSNA')",
  "CREATE INDEX IF NOT EXISTS idx_friday_date ON friday_schedules(friday_date)",
  "CREATE INDEX IF NOT EXISTS idx_kajian_active ON kajian_rutin(is_active, day_of_week)",
  "CREATE INDEX IF NOT EXISTS idx_irma_members_order ON irma_members(status, sort_order)",
  "CREATE INDEX IF NOT EXISTS idx_ig_logs_type_date ON ig_post_logs(post_type, target_date)"
];

const DEFAULT_ADS: readonly [string, string, string, string, string, string, string, string, string, number, number, number, number][] = [
  [
    'program',
    'Jumat Berkah',
    'Program Jumat Berkah Berbagi Porsi',
    "Setiap Hari Jumat • Ba'da Sholat Jumat",
    'Mari ikut berbagi nasi kotak & snack untuk jamaah dan warga sekitar Masjid Asmaul Husna. Warga dapat berdonasi melalui rekening/QRIS BKM atau menitipkan makanan langsung ke panitia.',
    'Target 120 Porsi',
    'Panitia Jumat Berkah',
    '',
    'JUMAT BERKAH',
    1,
    1,
    120,
    85,
  ],
  [
    'program',
    'PHBI & Syiar',
    'Peringatan Hari Besar Islam & Tabligh Akbar',
    'Agenda Syiar Masjid Asmaul Husna',
    'Rangkaian kegiatan syiar Islam, tausiyah, doa bersama, dan santunan sosial warga sekitar masjid. Terbuka untuk seluruh jamaah bapak-bapak, ibu-ibu, dan remaja.',
    'Terbuka Umum',
    'Bidang Imarah & PHBI',
    '',
    'PHBI & SYIAR',
    2,
    0,
    0,
    0,
  ],
  [
    'program',
    'Bantu Warga',
    'Santunan Yatim, Dhuafa & Wakaf Masjid',
    'Penyaluran Sosial Pekanan & Bulanan',
    'Program kepedulian sosial BKM untuk anak yatim, keluarga dhuafa, serta pemeliharaan fasilitas ibadah Masjid Asmaul Husna.',
    'Infaq Terbaik',
    'Bidang Sosial BKM',
    '',
    'BANTU WARGA',
    3,
    0,
    0,
    0,
  ],
  [
    'umkm',
    'Kuliner',
    'Katering Nasi Box & Aqiqah Berkah',
    'Dapur Ibu Hj. Siti • Warga SGC',
    'Menerima pesanan nasi box pengajian, Jumat Berkah, syukuran, dan aqiqah. Halal, higienis, dan bisa diantar langsung ke masjid.',
    'Mulai Rp 22.000',
    'Ibu Siti',
    '6281200001111',
    'UMKM WARGA SGC',
    1,
    0,
    0,
    0,
  ],
  [
    'umkm',
    'Jasa & Teknik',
    'Servis AC, Kipas & Listrik Rumah',
    'Teknisi Pak Hendra • Warga SGC',
    'Cuci AC, isi freon, perbaikan mesin cuci, dan instalasi listrik rumah tangga. Khusus jamaah sekitar masjid harga bersahabat.',
    'Cuci AC Rp 65.000',
    'Pak Hendra',
    '6281200002222',
    'JASA WARGA SGC',
    2,
    0,
    0,
    0,
  ],
  [
    'umkm',
    'Produk Muslim',
    'Madu Hutan Asli & Kurma Pilihan',
    'Toko Barokah • Sebelah Masjid',
    'Tersedia madu hutan murni, kurma Sukari & Ajwa, habbatussauda, serta perlengkapan ibadah. Bisa pesan lewat WA atau ambil sepulang sholat.',
    'Mulai Rp 45.000',
    'Bang Fauzi',
    '6281200003333',
    'HALAL MART SGC',
    3,
    0,
    0,
    0,
  ],
];

const DEFAULT_KAJIAN: readonly [string, string, string, string, string, string, string][] = [
  ['Kajian Subuh & Tafsir Pekanan', 'Ustadz H. Ahmad Fauzi, Lc.', 'Ahad', '05:30 - 06:45 WIB', 'Ruang Utama Masjid', 'Umum', "Kajian tafsir Al-Qur'an & sarapan bersama jamaah."],
  ['Ngaji Fikih Ibadah & Tahsin', 'Ustadz Abdul Rojak', 'Rabu', "Ba'da Maghrib - Isya", 'Ruang Utama Masjid', 'Bapak-Bapak & Pemuda', "Perbaikan bacaan Al-Qur'an dan fikih sholat harian."],
  ['Pengajian Majelis Taklim Ibu-Ibu', 'Ustadzah Hj. Aminah', 'Jumat', '15:30 - 17:00 WIB', 'Aula Masjid Asmaul Husna', 'Ibu-Ibu Jamaah', 'Kajian akhlak keluarga dan doa bersama.'],
];

const DEFAULT_IRMA_PROGRAMS: readonly [string, string, string, string, number][] = [
  ['Nongkrong Ngaji & Kajian Pemuda', "Sabtu Malam • Ba'da Isya", 'Kajian Pemuda', "Diskusi santai seputar akhlak, Al-Qur'an, dan kehidupan remaja muslim.", 1],
  ['Tim Media & Dokumentasi Masjid', 'Setiap Pekan', 'Media & Syiar', 'Pengelolaan dokumentasi kajian, PHBI, poster IG, dan live streaming masjid.', 2],
  ['Aksi Sosial & Relawan Jumat Berkah', 'Setiap Jumat', 'Sosial', 'Membantu distribusi paket Jumat Berkah, santunan yatim, dan kepanitiaan PHBI.', 3],
  ['Olahraga & Kebersamaan Remaja', 'Ahad Pagi', 'Olahraga', 'Futsal / badminton bareng pemuda sekitar masjid untuk mempererat ukhuwah.', 4],
];

const DEFAULT_IRMA_MEMBERS: readonly [string, string, string, number][] = [
  ['Rizky Pratama', 'Ketua IRMA', 'Koordinasi Umum', 1],
  ['Nadia Putri Azzahra', 'Sekretaris IRMA', 'Administrasi & Jadwal', 2],
  ['Fajar Ramadhan', 'Bendahara IRMA', 'Kas Kegiatan Pemuda', 3],
  ['Dimas Saputra', 'Koordinator Media & Syiar', 'Desain & Instagram', 4],
];

const DEFAULT_BKM_MEMBERS: readonly [string, string, string, number][] = [
  ['H. Ahmad Hidayat', 'Ketua BKM', 'Pimpinan Umum', 1],
  ['Ustadz H. Syarifuddin', 'Sekretaris BKM', 'Administrasi & Jadwal', 2],
  ['H. Bambang Sutrisno', 'Bendahara BKM', 'Keuangan & Kas Masjid', 3],
  ['Ustadz Abdul Rojak', 'Koordinator Imarah & PHBI', 'Ibadah & Kajian', 4],
];

/**
 * FAST-PATH ensureDb():
 * - Jika schema_version >= 232 sudah terpasang di Turso, selesai dalam 1 query (~40ms) tanpa mengulang 79 migrasi!
 * - Jika baru pertama kali / upgrade versi, jalankan batch Turso lalu simpan tanda versi.
 */
export async function ensureDb(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const conn = getClient();

    // Fast-path check (1 single query!)
    try {
      const meta = await conn.execute('SELECT schema_version FROM app_meta WHERE id=1 LIMIT 1');
      if (Number(meta.rows[0]?.schema_version ?? 0) >= TARGET_SCHEMA_VERSION) {
        return;
      }
    } catch {
      // Tabel app_meta belum ada — lanjut migrasi penuh 1x saja
    }

    // Batch 1: buat semua tabel sekaligus dalam 1 round-trip
    await conn.batch(
      TABLE_STATEMENTS.filter((s) => !s.toUpperCase().startsWith('PRAGMA')).map((sql) => ({ sql })),
      'write'
    );

    // Upgrade kolom aman secara paralel (tiap ALTER independen)
    await Promise.all(
      UPGRADE_ALTERS.map((sql) =>
        conn.execute(sql).catch(() => {
          // Kolom sudah ada — abaikan
        })
      )
    );

    // Batch 2: buat semua index & seed default sekaligus dalam 1 round-trip
    await conn.batch(
      INDEX_AND_SEED_STATEMENTS.map((sql) => ({ sql })),
      'write'
    );

    // Cek kebutuhan seed awal dalam 1 batch baca
    const counts = await conn.batch(
      [
        { sql: 'SELECT COUNT(*) AS total FROM public_ads' },
        { sql: 'SELECT COUNT(*) AS total FROM kajian_rutin' },
        { sql: 'SELECT COUNT(*) AS total FROM irma_programs' },
        { sql: 'SELECT COUNT(*) AS total FROM irma_members' },
        { sql: 'SELECT COUNT(*) AS total FROM committee_members' },
        { sql: 'SELECT COUNT(*) AS total FROM friday_schedules' },
      ],
      'read'
    );

    const seedBatch: { sql: string; args: InValue[] }[] = [];

    if (Number(counts[0]?.rows[0]?.total ?? 0) === 0) {
      for (const item of DEFAULT_ADS) {
        seedBatch.push({
          sql: `INSERT INTO public_ads(ad_group, category, title, subtitle, description, price_label, contact_name, contact_wa, badge_label, status, sort_order, is_jumat_berkah, jb_target_porsi, jb_terkumpul_porsi, auto_post_ig)
                VALUES(?,?,?,?,?,?,?,?,?,'approved',?,?,?,?,1)`,
          args: [...item],
        });
      }
    }
    if (Number(counts[1]?.rows[0]?.total ?? 0) === 0) {
      for (const k of DEFAULT_KAJIAN) {
        seedBatch.push({
          sql: `INSERT INTO kajian_rutin(title, ustadz, day_of_week, time_label, location, audience, description, auto_post_ig, is_active)
                VALUES(?,?,?,?,?,?,?,1,1)`,
          args: [...k],
        });
      }
    }
    if (Number(counts[2]?.rows[0]?.total ?? 0) === 0) {
      for (const p of DEFAULT_IRMA_PROGRAMS) {
        seedBatch.push({
          sql: `INSERT INTO irma_programs(title, schedule_label, category, description, status, sort_order)
                VALUES(?,?,?,?,'ongoing',?)`,
          args: [...p],
        });
      }
    }
    if (Number(counts[3]?.rows[0]?.total ?? 0) === 0) {
      for (const m of DEFAULT_IRMA_MEMBERS) {
        seedBatch.push({
          sql: `INSERT INTO irma_members(full_name, position, bidang, sort_order, status)
                VALUES(?,?,?,?,'active')`,
          args: [...m],
        });
      }
    }
    if (Number(counts[4]?.rows[0]?.total ?? 0) === 0) {
      for (const m of DEFAULT_BKM_MEMBERS) {
        seedBatch.push({
          sql: `INSERT INTO committee_members(full_name, position, bidang, sort_order, status, is_public)
                VALUES(?,?,?,?,'active',1)`,
          args: [...m],
        });
      }
    }
    if (Number(counts[5]?.rows[0]?.total ?? 0) === 0) {
      const now = new Date();
      const day = now.getDay();
      const add = (5 - day + 7) % 7;
      const nextFri = new Date(now.getTime() + add * 86400000);
      const ymd = nextFri.toISOString().slice(0, 10);
      seedBatch.push({
        sql: `INSERT INTO friday_schedules(friday_date, khatib, imam, muadzin, bilal, theme)
              VALUES(?,?,?,?,?,?)`,
        args: [ymd, 'Ustadz H. Ahmad Fauzi, Lc.', 'Ustadz Abdul Rojak', 'Bpk. Ridwan', 'Bpk. Mulyana', 'Menjaga Ukhuwah & Keberkahan Rezeki'],
      });
    }

    seedBatch.push({
      sql: 'INSERT OR REPLACE INTO app_meta(id, schema_version, updated_at) VALUES(1, ?, CURRENT_TIMESTAMP)',
      args: [TARGET_SCHEMA_VERSION],
    });

    await conn.batch(seedBatch, 'write');
  })().catch((err) => {
    initPromise = null;
    throw err;
  });
  return initPromise;
}
