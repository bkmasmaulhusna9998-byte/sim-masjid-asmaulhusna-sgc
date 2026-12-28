# BKM ASMAULHUSNA v2.0 — Turso + Vercel (Tanpa Terminal Lokal)

Aplikasi manajemen masjid berbasis **Next.js 15, React 19, TypeScript, Turso libSQL, dan Vercel** yang bisa langsung dipasang lewat browser (GitHub + Vercel + Turso) **tanpa perlu menjalankan perintah lokal/terminal**.

## Yang Sudah Dilengkapi di v2.0
1. **Zero-Terminal Setup:**
   - **Auto-Migrate Otomatis (18 tabel):** Saat web pertama kali dibuka di Vercel, server otomatis membuat seluruh 18 tabel + indeks + `mosque_profile` + `Kas Utama` di Turso.
   - **Halaman `/setup` Lewat Browser:** Jika belum ada akun, web otomatis membuka form pembuatan **Super Admin** pertama langsung di browser lalu mengunci halaman `/setup` secara permanen.
   - **Struktur ZIP Flat di Root:** Semua file (`package.json`, `app/`, `lib/`, `components/`, `db/`) langsung berada di root ZIP agar Vercel langsung mendeteksi Next.js.
2. **RBAC 8 Peran Terpusat (`lib/permissions.ts`):**
   - Super Admin, Ketua, Wakil Ketua, Sekretaris, Bendahara, Koordinator Bidang, Operator, dan Pengawas (Read-Only).
   - Verifikasi sesi mengecek status `is_active` langsung ke Turso + header keamanan HTTP.
3. **Keuangan, Multi-Akun Kas, Persetujuan & Laporan PDF/Excel:**
   - Modul **Akun Kas & Rekening** (`financial_accounts`) terhubung langsung ke transaksi.
   - Alur persetujuan Ketua/Super Admin (`pending` -> `approved` / `rejected` wajib alasan) + transaksi final terkunci permanen.
   - **Laporan Keuangan (`/dashboard/reports`):** ekspor **Excel 3-sheet (`.xlsx`)** dan **Cetak / Simpan PDF A4 Landscape** berkop masjid + kolom tanda tangan.
4. **Menu Mobile Drawer, Edit Data, Kelola Pengguna & Backup:**
   - Navigasi mobile (`☰`) lengkap untuk pengurus yang membuka dari HP.
   - Modal Edit di semua modul, Edit/Nonaktifkan/Reset Password Pengguna, Ganti Password Mandiri, dan **Backup Data (`.json` & `.sql`)** dengan redaksi `password_hash`.

## Cara Pasang Langsung di GitHub + Vercel (Tanpa Laptop/Terminal)
1. **Siapkan Turso:** Buat database `bkm-asmaulhusna` di https://turso.tech, salin **Database URL** (`libsql://...`) dan buat **Auth Token**.
2. **Upload ke GitHub:** Ekstrak `BKM_ASMAULHUSNA_v2.0_Turso_Vercel.zip`, lalu drag-and-drop **seluruh isi file & foldernya** (pastikan `package.json` berada langsung di halaman utama repositori, bukan di dalam subfolder!).
3. **Isi Environment Variables di Vercel** (Menu kiri → **Environment Variables**):
   - `TURSO_DATABASE_URL` = `libsql://...`
   - `TURSO_AUTH_TOKEN` = token dari Turso
   - `AUTH_SECRET` = kata acak rahasia minimal 32 karakter (contoh: gabungkan 40 huruf+angka acak)
   - `APP_URL` = `https://sim-masjid-asmaulhusna-sgc.vercel.app` (sesuaikan domain Vercel Anda)
4. **Redeploy di Vercel** → tunggu build selesai (~40–60 detik, bukan 3 detik) → klik **Visit** → isi form **Buat Super Admin** pertama langsung di layar!
