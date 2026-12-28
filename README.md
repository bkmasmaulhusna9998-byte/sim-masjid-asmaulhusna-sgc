# BKM ASMAULHUSNA — Starter Web Application

Starter aplikasi internal manajemen satu masjid berbasis PHP 8.2+ dan MySQL 8+. Paket ini menyediakan autentikasi dasar, session hardening, pembatasan percobaan login, CSRF token, password hashing, prepared statements, audit log, dashboard ringkasan, serta pencatatan transaksi keuangan yang menunggu persetujuan.

## Kebutuhan
- PHP 8.2 atau lebih baru
- MySQL 8.0+ / MariaDB yang kompatibel
- Ekstensi PHP PDO MySQL
- HTTPS aktif untuk penggunaan online

## Instalasi lokal / cPanel
1. Buat database MySQL bernama `bkm_asmaulhusna`.
2. Import `sql/database.sql` melalui phpMyAdmin.
3. Salin `config/config.example.php` menjadi `config/config.php`.
4. Isi host, nama database, username, dan password database.
5. Arahkan document root domain ke folder `public`. Jika hosting tidak mengizinkan, pindahkan isi `public` ke `public_html` dan sesuaikan jalur `require` pada `index.php`.
6. Buka `/setup.php`, lalu buat akun Super Admin dengan kata sandi minimal 12 karakter.
7. Segera hapus `setup.php` setelah admin berhasil dibuat.
8. Buka `/index.php?page=login` dan masuk.

## Catatan keamanan wajib sebelum produksi
- Pastikan HTTPS aktif.
- Jangan letakkan `config/config.php`, folder `app`, `sql`, dan `storage` di area publik. Cara terbaik: document root hanya folder `public`.
- Batasi izin folder/file sesuai kebutuhan hosting; jangan gunakan permission 777.
- Siapkan backup database dan file terenkripsi di lokasi terpisah, dan uji pemulihannya.
- Buat kebijakan persetujuan transaksi dua orang, bukti transaksi, penutupan periode, dan rekonsiliasi kas sebelum dipakai operasional.
- Konfigurasikan role/permission sesuai struktur pengurus sebelum akun selain Super Admin diberikan.
- Tambahkan validasi unggahan, antivirus bila tersedia, kebijakan retensi data, dan prosedur persetujuan akses data pribadi.
- Jangan gunakan data jamaah nyata saat pengujian.

## Status implementasi
Ini adalah fondasi/MVP awal, bukan sistem produksi yang seluruh modulnya telah selesai. Dashboard, login, audit log, dan input transaksi dasar berfungsi. Modul profil, pengurus, program, jamaah, aset, surat, laporan, pengelolaan pengguna, persetujuan transaksi, unggah dokumen, ekspor PDF/Excel, backup terjadwal, dan manajemen izin granular masih memerlukan implementasi lanjutan dan pengujian.
