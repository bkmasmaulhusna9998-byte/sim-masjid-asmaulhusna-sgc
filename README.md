# MASJID ASMAUL HUSNA — Portal Warga, IRMA, Auto-Post IG & SIM BKM v2.3

Sistem terpadu **Website Resmi Warga (`MASJID ASMAUL HUSNA`)** dan **Panel Internal BKM 5-Menu Ringkas** berbasis **Next.js 15, React 19, TypeScript, Turso libSQL, dan Vercel**.

## Fitur Utama v2.3
1. **Panel Internal 5 Menu Ringkas (Bebas Scroll di PC & 5 Ikon Bawah di HP):**
   - **Beranda:** saldo kas terverifikasi, antrean persetujuan Ketua, jadwal sholat online, petugas Jumat terdekat, antrean UMKM, dan status Auto-Post IG.
   - **Ibadah & Program:** Jadwal Sholat Online Kemenag RI (Subang & 18 kota), Jadwal Petugas Jumat, Kajian Rutin, Program Masjid/PHBI + **Program Jumat Berkah** (progres porsi pekanan), dan **Studio Auto-Post Instagram (30 Desain)**.
   - **Keuangan & Sosial:** Transaksi Kas + persetujuan Ketua, Kantong/Akun Kas, Laporan Excel 3-sheet & PDF A4, Rekening & QRIS Infaq (+ sakelar ON/OFF kas publik), serta **Bantu Warga** (santunan & zakat).
   - **UMKM Warga:** Moderasi 3 poster UMKM Warga SGC, promosi 1-klik ke IG Story, dan moderasi komentar warga.
   - **IRMA & Pengurus:** Menu khusus **IRMA (Remaja Masjid)** lengkap pengurus + program + link Instagram & Grup WA IRMA, susunan **Pengurus BKM** bergaya **Gaya B — Belakang Awan (tanpa frame kotak)**, Inventaris Barang, Notulen & Dokumen, serta Profil & Akun 4 Peran (*Ketua BKM, Bendahara, Sekretaris, Operator/Media*).
2. **Jadwal Sholat Online Kemenag RI + Cache Turso:**
   - Otomatis mengambil jadwal resmi Kemenag RI (cadangan Aladhan Method 20) dengan cache di Turso agar cepat dan tahan gangguan.
3. **Auto-Post Instagram Story (30 Desain Bergantian Tiap Hari):**
   - Cron otomatis berjalan di Vercel setiap malam pukul **22:30 WIB** (`30 15 * * *` UTC) — sebelum pukul 23:00 WIB — menerbitkan IG Story **Jadwal Sholat besok (H+1)** dengan **30 desain berbeda** yang otomatis berulang di bulan berikutnya, ditambah Story **Ngaji Rutinan**, **Program Masjid**, dan **Bantu UMKM SGC**.
   - **Kas Masjid dikecualikan permanen** dari Instagram (hanya tampil di website).
   - Mendukung **auto-publish langsung via Instagram Graph API** (isi `IG_USER_ID` & `IG_ACCESS_TOKEN` di Vercel Environment Variables) maupun **unduh PNG 1080×1920 1-klik** langsung dari Studio IG.

## Cara Deploy di GitHub + Vercel
1. Ekstrak `BKM_ASMAULHUSNA_v2.3_Turso_Vercel.zip` dan unggah seluruh isinya langsung ke halaman depan (root) repositori GitHub Anda.
2. Pastikan 4 variabel wajib di Vercel terisi: `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `AUTH_SECRET`, `APP_URL`.
3. Opsional untuk Auto-Publish IG otomatis: tambahkan `IG_USER_ID`, `IG_ACCESS_TOKEN`, dan `CRON_SECRET` di Vercel Environment Variables.
4. Klik **Redeploy** (matikan Build Cache) → selesai! Database 28 tabel otomatis terbuat/di-upgrade tanpa menghapus data lama.
