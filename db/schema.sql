PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'operator' CHECK(role IN ('super_admin','ketua','wakil_ketua','sekretaris','bendahara','koordinator','operator','pengawas')),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS mosque_profile (
  id INTEGER PRIMARY KEY CHECK(id=1),
  name TEXT NOT NULL DEFAULT 'BKM ASMAULHUSNA',
  address TEXT DEFAULT '',
  village TEXT DEFAULT '',
  district TEXT DEFAULT '',
  regency TEXT DEFAULT '',
  province TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  vision TEXT DEFAULT '',
  mission TEXT DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS committee_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  position TEXT NOT NULL,
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  start_date TEXT DEFAULT '',
  end_date TEXT DEFAULT '',
  status TEXT DEFAULT 'active',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS financial_accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  account_type TEXT NOT NULL DEFAULT 'cash' CHECK(account_type IN ('cash','bank','ewallet','qris')),
  bank_name TEXT DEFAULT '',
  account_number TEXT DEFAULT '',
  account_holder TEXT DEFAULT '',
  opening_balance REAL NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_date TEXT NOT NULL,
  account_id INTEGER DEFAULT 1,
  type TEXT NOT NULL CHECK(type IN ('income','expense')),
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount REAL NOT NULL CHECK(amount > 0),
  payment_method TEXT DEFAULT 'Tunai',
  reference_no TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  rejection_reason TEXT DEFAULT '',
  created_by INTEGER,
  approved_by INTEGER,
  approved_at TEXT DEFAULT '',
  updated_by INTEGER,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(account_id) REFERENCES financial_accounts(id),
  FOREIGN KEY(created_by) REFERENCES users(id),
  FOREIGN KEY(approved_by) REFERENCES users(id),
  FOREIGN KEY(updated_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS programs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  bidang TEXT DEFAULT '',
  description TEXT DEFAULT '',
  start_date TEXT DEFAULT '',
  end_date TEXT DEFAULT '',
  budget_plan REAL DEFAULT 0,
  status TEXT DEFAULT 'planned',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  activity_date TEXT NOT NULL,
  location TEXT DEFAULT '',
  coordinator TEXT DEFAULT '',
  description TEXT DEFAULT '',
  status TEXT DEFAULT 'planned',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  address TEXT DEFAULT '',
  joined_at TEXT DEFAULT '',
  status TEXT DEFAULT 'active',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS donors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS social_assistance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  recipient_name TEXT NOT NULL,
  assistance_type TEXT NOT NULL,
  amount REAL DEFAULT 0,
  assistance_date TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  status TEXT DEFAULT 'planned',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asset_name TEXT NOT NULL,
  asset_code TEXT UNIQUE,
  category TEXT DEFAULT '',
  quantity INTEGER DEFAULT 1,
  condition TEXT DEFAULT 'Baik',
  location TEXT DEFAULT '',
  purchase_date TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS incoming_letters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  letter_number TEXT DEFAULT '',
  sender TEXT NOT NULL,
  subject TEXT NOT NULL,
  letter_date TEXT DEFAULT '',
  received_date TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS outgoing_letters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  letter_number TEXT DEFAULT '',
  recipient TEXT NOT NULL,
  subject TEXT NOT NULL,
  letter_date TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS meetings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  meeting_date TEXT NOT NULL,
  location TEXT DEFAULT '',
  attendees TEXT DEFAULT '',
  minutes TEXT DEFAULT '',
  follow_up TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  document_type TEXT DEFAULT '',
  document_number TEXT DEFAULT '',
  document_date TEXT DEFAULT '',
  storage_url TEXT DEFAULT '',
  visibility TEXT DEFAULT 'internal' CHECK(visibility IN ('internal','pimpinan','publik')),
  notes TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS backup_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exported_by INTEGER,
  format TEXT NOT NULL CHECK(format IN ('json','sql','xlsx_report')),
  table_count INTEGER DEFAULT 0,
  row_count INTEGER DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(exported_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  action TEXT NOT NULL,
  resource TEXT DEFAULT '',
  record_id INTEGER,
  details TEXT DEFAULT '',
  ip_address TEXT DEFAULT '',
  user_agent TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS login_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL,
  ip_address TEXT DEFAULT '',
  succeeded INTEGER NOT NULL DEFAULT 0,
  attempted_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(status);
CREATE INDEX IF NOT EXISTS idx_transactions_account ON transactions(account_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_resource ON audit_logs(resource);
CREATE INDEX IF NOT EXISTS idx_login_username ON login_attempts(username, attempted_at);
CREATE INDEX IF NOT EXISTS idx_backup_created ON backup_logs(created_at);

INSERT OR IGNORE INTO mosque_profile(id, name) VALUES (1, 'BKM ASMAULHUSNA');
INSERT OR IGNORE INTO financial_accounts(id, name, account_type, opening_balance, is_active) VALUES (1, 'Kas Utama', 'cash', 0, 1);
CREATE TABLE IF NOT EXISTS public_ads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ad_group TEXT NOT NULL CHECK(ad_group IN ('program','umkm')),
  category TEXT NOT NULL DEFAULT 'Umum',
  title TEXT NOT NULL,
  subtitle TEXT DEFAULT '',
  description TEXT NOT NULL,
  price_label TEXT DEFAULT '',
  contact_name TEXT DEFAULT '',
  contact_wa TEXT DEFAULT '',
  image_url TEXT DEFAULT '',
  badge_label TEXT DEFAULT '',
  cta_url TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public_ad_comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ad_id INTEGER NOT NULL,
  author_name TEXT NOT NULL,
  message TEXT NOT NULL,
  is_official INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(ad_id) REFERENCES public_ads(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_code TEXT NOT NULL UNIQUE,
  request_type TEXT NOT NULL CHECK(request_type IN ('layanan','aspirasi')),
  category TEXT NOT NULL DEFAULT 'Umum',
  requester_name TEXT NOT NULL,
  requester_phone TEXT DEFAULT '',
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'menunggu' CHECK(status IN ('menunggu','diproses','selesai','ditolak')),
  admin_reply TEXT DEFAULT '',
  handled_by INTEGER,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(handled_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS public_settings (
  id INTEGER PRIMARY KEY CHECK(id=1),
  portal_title TEXT NOT NULL DEFAULT 'MASJID ASMAUL HUSNA',
  portal_subtitle TEXT DEFAULT 'Portal Warga & Informasi Resmi Masjid',
  show_kas_public INTEGER NOT NULL DEFAULT 1,
  allow_umkm_submit INTEGER NOT NULL DEFAULT 1,
  allow_service_submit INTEGER NOT NULL DEFAULT 1,
  allow_comments INTEGER NOT NULL DEFAULT 1,
  prayer_city TEXT DEFAULT 'Subang, Jawa Barat',
  subuh TEXT DEFAULT '04:22',
  dzuhur TEXT DEFAULT '11:55',
  ashar TEXT DEFAULT '15:18',
  maghrib TEXT DEFAULT '18:04',
  isya TEXT DEFAULT '19:19',
  khatib_jumat TEXT DEFAULT 'Ustadz H. Ahmad Fauzi, Lc.',
  imam_jumat TEXT DEFAULT 'Ustadz Abdul Rojak',
  infaq_bank TEXT DEFAULT 'Bank Syariah Indonesia (BSI)',
  infaq_rekening TEXT DEFAULT '7123456789',
  infaq_atas_nama TEXT DEFAULT 'BKM Masjid Asmaul Husna',
  qris_url TEXT DEFAULT '',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_public_ads_group_status ON public_ads(ad_group, status);
CREATE INDEX IF NOT EXISTS idx_public_comments_ad ON public_ad_comments(ad_id);
CREATE INDEX IF NOT EXISTS idx_public_requests_ticket ON public_requests(ticket_code);
CREATE INDEX IF NOT EXISTS idx_public_requests_status ON public_requests(status);

INSERT OR IGNORE INTO public_settings(id, portal_title) VALUES (1, 'MASJID ASMAUL HUSNA');

CREATE TABLE IF NOT EXISTS prayer_cache (
  date_str TEXT PRIMARY KEY,
  city_id TEXT NOT NULL DEFAULT '1217',
  city_name TEXT NOT NULL DEFAULT 'Kab. Subang',
  imsak TEXT DEFAULT '04:12',
  subuh TEXT NOT NULL DEFAULT '04:22',
  terbit TEXT DEFAULT '05:40',
  dhuha TEXT DEFAULT '06:08',
  dzuhur TEXT NOT NULL DEFAULT '11:55',
  ashar TEXT NOT NULL DEFAULT '15:18',
  maghrib TEXT NOT NULL DEFAULT '18:04',
  isya TEXT NOT NULL DEFAULT '19:19',
  source TEXT DEFAULT 'kemenag',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS friday_schedules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  friday_date TEXT NOT NULL,
  khatib TEXT NOT NULL,
  imam TEXT DEFAULT '',
  muadzin TEXT DEFAULT '',
  bilal TEXT DEFAULT '',
  theme TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS kajian_rutin (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  ustadz TEXT NOT NULL,
  day_of_week TEXT NOT NULL DEFAULT 'Ahad',
  time_label TEXT NOT NULL DEFAULT 'Ba''da Subuh',
  location TEXT DEFAULT 'Ruang Utama Masjid',
  audience TEXT DEFAULT 'Umum',
  description TEXT DEFAULT '',
  auto_post_ig INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS irma_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  position TEXT NOT NULL,
  bidang TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  instagram TEXT DEFAULT '',
  photo_url TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS irma_programs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  schedule_label TEXT DEFAULT '',
  category TEXT DEFAULT 'Kegiatan Pemuda',
  description TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'ongoing' CHECK(status IN ('planned','ongoing','completed','cancelled')),
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ig_post_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_type TEXT NOT NULL CHECK(post_type IN ('sholat','kajian','program','umkm')),
  ref_id INTEGER,
  target_date TEXT DEFAULT '',
  design_day INTEGER DEFAULT 1,
  image_url TEXT DEFAULT '',
  caption TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'manual' CHECK(status IN ('published','failed','skipped','manual')),
  ig_media_id TEXT DEFAULT '',
  error_message TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_friday_date ON friday_schedules(friday_date);
CREATE INDEX IF NOT EXISTS idx_kajian_active ON kajian_rutin(is_active, day_of_week);
CREATE INDEX IF NOT EXISTS idx_irma_members_order ON irma_members(status, sort_order);
CREATE INDEX IF NOT EXISTS idx_ig_logs_type_date ON ig_post_logs(post_type, target_date);

CREATE TABLE IF NOT EXISTS app_meta (
  id INTEGER PRIMARY KEY CHECK(id=1),
  schema_version INTEGER NOT NULL DEFAULT 23,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

