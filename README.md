# Sistem Manajemen Antrean & Pasien Klinik Hewan

Aplikasi web berbasis **PHP 8** dan **MySQL 8** dengan REST API serta integrasi **OmniRoute** untuk Ujian Akhir Praktikum Pemrograman API (PMI 1326).

- **Mahasiswa:** Razzi Ronaldi (NPM `25781020`)
- **Studi Kasus:** Studi Kasus 1: Klinik Hewan (`25781020`, digit terakhir `0 mod 5 = 0`)
- **Dokumen Kebutuhan:** [docs/DAFTAR_KEBUTUHAN.md](docs/DAFTAR_KEBUTUHAN.md)
- **Dokumentasi Endpoint API:** [docs/DAFTAR_ENDPOINT.md](docs/DAFTAR_ENDPOINT.md)
- **Berkas SQL:** [database/klinik_hewan.sql](database/klinik_hewan.sql)

## Fitur Utama

1. **Login Petugas:** Autentikasi berbasis sesi PHP (`HttpOnly`, `SameSite=Lax`) dengan hash bcrypt. Pemilik hewan tidak memiliki akses login.
2. **Data Pasien & Pencarian Riwayat:** Pencatatan `nama_hewan`, `jenis`, `umur`, `nama_pemilik`, dan `no_hp` (non-unique, mendukung banyak hewan bernama sama maupun banyak hewan per pemilik). Pencarian lewat nama hewan atau nomor HP menampilkan seluruh riwayat kunjungan termasuk status `selesai` dan `batal`.
3. **Antrean Prioritas Darurat + FIFO:** Menampilkan antrean berstatus `menunggu` dan `diperiksa`. Pasien `darurat` diprioritaskan di atas, sedangkan `sedang` dan `rendah` mengikuti urutan waktu kedatangan.
4. **Asisten AI OmniRoute (Server-Side):** Meringkas keluhan menjadi 1-2 kalimat dan mengusulkan urgensi (`rendah`, `sedang`, atau `darurat`) tanpa diagnosis dan tanpa menyebut obat. Hasil ringkasan dapat ditinjau dan diedit sebelum disimpan, dengan fallback manual jika layanan AI gagal atau lambat.
5. **Audit Tanpa Hapus:** Penghapusan fisik kunjungan ditolak (`DELETE /api/kunjungan/{id}` mengembalikan `405`). Kesalahan input ditandai berstatus `batal` agar tetap tercatat di riwayat pasien.

## Struktur Direktori

```text
UAS_KlinikHewan_25781020/
├── api/                    # Backend REST API PHP 8 (PDO MySQL + OmniRoute proxy)
│   ├── controllers/        # auth, hewan, ai, kunjungan
│   ├── services/           # omniroute.php (server-side cURL + parser + guard)
│   ├── auth.php              # Manajemen sesi petugas
│   ├── db.php              # Koneksi PDO MySQL
│   ├── env.php             # Loader .env lokal
│   ├── http.php            # Helper JSON, validasi, security headers
│   └── router.php          # Routing /api/*
├── database/
│   └── klinik_hewan.sql    # Skema 3 tabel + seed petugas & data contoh
├── docs/
│   ├── DAFTAR_KEBUTUHAN.md # Daftar kebutuhan + fitur ditolak/ditunda
│   └── DAFTAR_ENDPOINT.md  # Spesifikasi 10 endpoint + contoh request/response
├── frontend/               # Source UI React + Tailwind + Framer Motion + Lucide
├── public/                 # Hasil build UI + api.php + .htaccess
├── tests/
│   └── api_test.php        # Uji otomatis unit & integrasi API
├── router.php              # Router PHP built-in server (API + UI)
├── .env.example            # Template konfigurasi
└── .gitignore              # Mengecualikan .env dari git
```

## Cara Menjalankan Secara Lokal

### 1. Impor Basis Data MySQL
Pastikan layanan MySQL berjalan (misalnya lewat Laragon atau XAMPP), lalu impor skema:
```powershell
Get-Content -Raw database/klinik_hewan.sql | mysql -u root
```

### 2. Siapkan Berkas `.env`
Salin `.env.example` menjadi `.env`, lalu isi `OMNIROUTE_API_KEY` dan `OMNIROUTE_MODEL`:
```powershell
Copy-Item .env.example .env
```
Contoh isi `.env`:
```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=klinik_hewan
DB_USER=root
DB_PASS=

OMNIROUTE_URL=https://omni.ib-center.com/v1/chat/completions
OMNIROUTE_MODEL=bansos.v1.prodi.mi
OMNIROUTE_API_KEY=ISI_API_KEY_DI_SINI
OMNIROUTE_TIMEOUT=30
```

### 3. Jalankan Server PHP
Jalankan PHP built-in server (hasil build UI sudah tersedia di folder `public/`):
```powershell
php -S 127.0.0.1:8000 router.php
```
Buka di browser: `http://127.0.0.1:8000`

Jika mengubah kode di folder `frontend/`, build ulang agar `public/` terbarui:
```powershell
cd frontend; npm install; npm run build
```

## Akun Demo Petugas

Password disimpan sebagai hash bcrypt pada `database/klinik_hewan.sql`:
- **Dokter:** `steve` / `VetSteve#2026`
- **Resepsionis:** `carol` / `VetCarol#2026`

## Pengujian Otomatis

Jalankan server PHP di satu terminal, lalu jalankan skrip pengujian di terminal lain:
```powershell
php tests/api_test.php http://127.0.0.1:8000
```
