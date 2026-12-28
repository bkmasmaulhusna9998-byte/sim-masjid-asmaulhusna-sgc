import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { db, ensureDb } from '../lib/db';

async function main() {
  await ensureDb();
  const name = process.env.ADMIN_NAME?.trim();
  const username = process.env.ADMIN_USERNAME?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!name || !username || !password || password.length < 12) {
    throw new Error('Set ADMIN_NAME, ADMIN_USERNAME, dan ADMIN_PASSWORD (minimal 12 karakter).');
  }

  const existing = await db.execute({
    sql: 'SELECT id FROM users WHERE lower(username)=? LIMIT 1',
    args: [username],
  });
  if (existing.rows.length > 0) {
    console.log(`Akun "${username}" sudah ada.`);
    return;
  }

  const hash = await bcrypt.hash(password, 12);
  await db.execute({
    sql: 'INSERT INTO users(name,username,password_hash,role,is_active) VALUES(?,?,?,?,1)',
    args: [name, username, hash, 'super_admin'],
  });
  console.log(`Akun Super Admin "${username}" berhasil dibuat.`);
}

main().catch((err) => {
  console.error('Seed gagal:', err);
  process.exit(1);
});
