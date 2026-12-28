import 'dotenv/config';
import { ensureDb } from '../lib/db';

ensureDb()
  .then(() => {
    console.log('Migrasi selesai: 18 tabel + indeks + data awal berhasil dipastikan.');
  })
  .catch((err) => {
    console.error('Migrasi gagal:', err);
    process.exit(1);
  });
