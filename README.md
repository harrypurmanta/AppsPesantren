# SIM-Santri — Sistem Manajemen & Dompet Digital Pesantren

Aplikasi manajemen akademik pesantren, pembayaran SPP otomatis, dan transaksi *cashless* uang jajan santri berbasis **React JS + Vite + Tailwind CSS PWA** (`frontend/`) dan **Laravel REST API + Sanctum + MySQL InnoDB** (`backend/`).

## Fitur Lengkap Sesuai PRD (Modul A s/d Modul E)

- **Modul A (Autentikasi RBAC & Data Master):**
  - Login dengan **Nomor HP atau Email** (`FR-01`) + modal konfirmasi sebelum Logout.
  - Satu akun Wali Santri terhubung ke banyak anak (*Child Switcher* `FR-02`).
  - *Soft Delete* dengan modal konfirmasi wajib & fitur *Pulihkan/Restore* (`FR-03`) untuk Santri, Kelas, Kamar, Jadwal, Pengguna, dan Unit Kantin.
- **Modul B (Akademik & Monitoring Kegiatan):**
  - Penyusunan jadwal kegiatan harian per kelas: **Kitab, Tahfidz, Sekolah Formal** (`FR-04`).
  - **Presensi Cepat Ustadz** (*1-tap Hadir, Sakit, Izin, Alfa*) per sesi kegiatan (`FR-05`).
  - Monitoring jadwal hari ini, persentase kehadiran bulanan, dan catatan perkembangan/hafalan dari Ustadz di portal Wali Santri (`FR-06`).
- **Modul C (Manajemen Iuran / SPP Bulanan):**
  - Generator tagihan SPP otomatis setiap tanggal 1 pukul 00:05 WIB via Laravel Scheduler (`php artisan spp:generate-monthly`, `FR-07`) + tombol manual di panel Admin.
  - Pembayaran tagihan via **QRIS / Virtual Account** dengan pembaruan status **Lunas** otomatis via Webhook (`/api/webhooks/payment` + tombol simulasi webhook di UI, `FR-08`) serta opsi bayar tunai di loket TU.
  - Penerbitan **Kuitansi Digital PDF** resmi (`DomPDF`) & log notifikasi otomatis WhatsApp/Telegram (`FR-09`).
- **Modul D (Uang Jajan & Dompet Digital Cashless):**
  - Top-up saldo uang jajan online (minimal **Rp10.000**, `FR-10`) & top-up tunai loket TU.
  - Pengaturan **Limit Pengeluaran Harian** & blokir kartu sementara oleh Wali Santri (`FR-11`).
  - Terminal **POS Kasir Kantin/Koperasi**: scan kartu QR/RFID + numpad **4-Digit PIN Santri**, validasi saldo & kuota limit harian, pemotongan saldo dengan **ACID Database Transaction (`lockForUpdate`) + Ledger** (`saldo_sebelum`, `saldo_sesudah`), proteksi salah PIN 5x, dan rekap penjualan harian (`FR-12`).
  - Riwayat mutasi uang jajan & notifikasi belanja real-time untuk Wali Santri (`FR-13`).
- **Modul E (Pelaporan, Settlement Kantin & Ekspor Data):**
  - Ekspor rekapitulasi pembayaran & tunggakan SPP ke **Excel/CSV**, **PDF**, dan **Arsip ZIP Kuitansi Bulanan** (`FR-14`).
  - Ekspor laporan arus kas kantin & rekonsiliasi *settlement* per unit kantin/koperasi ke **Excel/CSV** dan **PDF** (`FR-14`).

## Cara Menjalankan Aplikasi (Lokal)

Klik dua kali **`start-dev.bat`** atau buka:
- **Frontend React JS PWA:** `http://127.0.0.1:5173`
- **Backend Laravel API:** `http://127.0.0.1:8000`

*(Jika melakukan perubahan kode React JS di `frontend/`, jalankan **`build-production.bat`** sebelum `git commit && git push` agar hasil build `index.html` & `assets/` di root ikut terbarui di server hosting).*

## Panduan Deploy Production di Hostinger (`LiteSpeed / Apache`)

Repositori ini telah dikonfigurasi siap jalan pada satu domain/subdomain Hostinger (`public_html`) melalui root `.htaccess`, `index.html` (React JS SPA), dan `index.php` (gateway Laravel `/api/*`):

1. **Ubah Versi PHP Subdomain ke PHP 8.3 atau 8.4**
   - Masuk ke **Hostinger hPanel** → pilih website/subdomain → **Advanced → PHP Configuration** → pilih **PHP 8.3** atau **PHP 8.4** → klik **Update**.
2. **Tarik Kode Terbaru dari GitHub**
   - Melalui menu **Git** di hPanel (klik **Deploy**) atau via **SSH Terminal**:
     ```bash
     cd domains/bintangtimurprestasi.com/public_html/pesantren  # sesuaikan path folder subdomain Anda
     git pull origin main
     ```
3. **Jalankan Script Otomatis Backend & Database via SSH**
   - Pertama kali:
     ```bash
     bash deploy-hostinger.sh
     ```
   - Edit `backend/.env` (`nano backend/.env`) dan isi `DB_DATABASE`, `DB_USERNAME`, serta `DB_PASSWORD` sesuai database MySQL yang Anda buat di Hostinger hPanel.
   - Jalankan sekali lagi untuk migrasi & data awal:
     ```bash
     bash deploy-hostinger.sh
     ```
4. **(Opsional) Cron Job Tagihan SPP Otomatis Tanggal 1**
   - Tambahkan di hPanel → **Advanced → Cron Jobs** (setiap menit atau harian):
     `cd /path/folder/subdomain/backend && /opt/alt/php83/usr/bin/php artisan schedule:run >> /dev/null 2>&1`

## Akun Demo (Password: `password123` | PIN Kartu Santri: `1234`)

| Peran (RBAC) | Nomor HP | Email | Keterangan |
| :--- | :--- | :--- | :--- |
| **Super Admin / TU** | `0811000001` | `admin@pesantren.id` | Master Data, Jadwal, Tagihan SPP, Laporan CSV/PDF/ZIP |
| **Ustadz / Wali Kelas** | `0811000002` | `ustadz@pesantren.id` | Presensi Cepat, Jadwal Kelas & Catatan Hafalan Santri |
| **Kasir Kantin** | `0811000003` | `kasir@pesantren.id` | POS Cashless (`SNT-100001`, `SNT-100002`, `SNT-100003`) + PIN `1234` |
| **Wali Santri (2 Anak)** | `081234567890` | `wali@pesantren.id` | Monitoring 2 Anak (Zaki & Nabila), Bayar SPP QRIS/VA, Top-Up & Limit |
