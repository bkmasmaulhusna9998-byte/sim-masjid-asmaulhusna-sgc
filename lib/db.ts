import { createClient, type InValue } from '@libsql/client';

type DbClient = ReturnType<typeof createClient>;
let client: DbClient | undefined;
let initPromise: Promise<void> | null = null;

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
  "CREATE TABLE IF NOT EXISTS login_attempts (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  username TEXT NOT NULL,\n  ip_address TEXT DEFAULT '',\n  succeeded INTEGER NOT NULL DEFAULT 0,\n  attempted_at TEXT DEFAULT CURRENT_TIMESTAMP\n)"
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
  "INSERT OR IGNORE INTO financial_accounts(id, name, account_type, opening_balance, is_active) VALUES (1, 'Kas Utama', 'cash', 0, 1)"
];

/**
 * Otomatis membuat 18 tabel + upgrade kolom v1->v2 + indeks + data awal pada database Turso
 * saat aplikasi pertama kali diakses — tanpa perlu terminal lokal!
 */
export async function ensureDb(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const conn = getClient();
    for (const sql of TABLE_STATEMENTS) {
      await conn.execute(sql);
    }
    for (const alterSql of UPGRADE_ALTERS) {
      try {
        await conn.execute(alterSql);
      } catch {
        // Kolom sudah ada — abaikan dengan aman
      }
    }
    for (const sql of INDEX_AND_SEED_STATEMENTS) {
      await conn.execute(sql);
    }
  })().catch((err) => {
    initPromise = null;
    throw err;
  });
  return initPromise;
}
