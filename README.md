# MASJID ASMAUL HUSNA — Portal Warga & SIM BKM v2.1 (Turso + Vercel)

Aplikasi terpadu **Website Publik Warga ("MASJID ASMAUL HUSNA")** dan **Panel Internal SIM BKM** berbasis **Next.js 15, React 19, TypeScript, Turso libSQL, dan Vercel** — 100% bisa dipasang langsung dari browser tanpa terminal lokal.

## Arsitektur Terpisah (Publik vs Internal)
1. **Portal Publik Warga (`/` — Tanpa Login, Akses Terbatas & Aman):**
   - **Logo resmi BKM ASMAUL HUSNA** (`/logo-bkm.png`) & palet warna Hijau Zamrud (`#1C432A`), Emas Sampanye (`#C3AB74`), dan Krem Gading (`#FAF5EB`).
   - **Section 1 (Paling Atas):** **Iklan Program Masjid** — 3 poster sejajar (ukuran poster dibagi 3) + detail & komentar warga.
   - **Section 2:** **Jadwal Sholat Harian** + countdown WIB + Info Khatib & Imam Jumat.
   - **Section 3:** **Iklan UMKM & Usaha Warga** — 3 poster sejajar proporsi identik + filter kategori + tombol WA + komentar warga.
   - **Section 4 (Terpisah di Bawahnya):** **Transparansi Kas & Infaq Masjid** — hanya ringkasan transaksi `approved` & saldo akun kas + grafik 6 bulan + rekening/QRIS infaq (bisa disembunyikan/ditampilkan lewat sakelar di Panel Internal).
   - **Section 5:** **Permintaan Umum Terbatas** — Ajukan Iklan UMKM (wajib moderasi), Layanan Masjid bertiket (`REQ-YYYY-XXXX`), Aspirasi Privat, dan Cek Status Tiket (tanpa membocorkan data warga lain).
2. **Panel Internal SIM BKM (`/dashboard/...` — Terkunci JWT HttpOnly Cookie + bcrypt + RBAC 8 Peran):**
   - **Portal Publik & Moderasi (`/dashboard/publik`):** kelola poster Program Masjid, setujui/tolak Iklan UMKM, hapus komentar, balas Tiket Layanan, atur jadwal sholat, QRIS infaq, dan sakelar kontrol publik.
   - **Seluruh fitur SIM BKM v2.0:** 22 tabel auto-migrate Turso, Akun Kas & Transaksi (workflow persetujuan Ketua), Laporan Keuangan Excel 3-sheet & PDF A4, 13 modul organisasi/kesekretariatan, Pengguna RBAC, Audit Aktivitas, dan Backup JSON/SQL.

## Cara Pasang di GitHub + Vercel (Tanpa Lokal / Terminal)
1. Ekstrak `BKM_ASMAULHUSNA_v2.1_Turso_Vercel.zip` — pastikan semua isi (`package.json`, `app/`, `components/`, `lib/`, `db/`, `public/`, `scripts/`) diunggah langsung ke **halaman utama (root)** repositori GitHub (jangan dibungkus subfolder).
2. Pastikan 4 Environment Variables di Vercel sudah terisi:
   - `TURSO_DATABASE_URL`
   - `TURSO_AUTH_TOKEN`
   - `AUTH_SECRET` (acak minimal 32 karakter)
   - `APP_URL` (contoh: `https://sim-masjid-asmaulhusna-sgc.vercel.app`)
3. Klik **Redeploy** di Vercel → tunggu build (~45–60 detik) → klik **Visit**.
4. Website publik **MASJID ASMAUL HUSNA** langsung tampil! Untuk membuat akun **Super Admin** pertama (jika belum ada), klik tombol **`⚙ Aktivasi Admin`** di pojok kanan atas (`/setup`).
