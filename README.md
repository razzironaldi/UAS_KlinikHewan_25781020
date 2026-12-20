# Sistem Manajemen Antrean & Pasien Klinik Hewan

Aplikasi web **PHP 8 + MySQL 8** dengan REST API dan integrasi AI **OmniRoute** untuk **Ujian Akhir Praktikum Pemrograman API (PMI 1326)**.

- **Mahasiswa:** Razzi Ronaldi (NPM `25781020`)
- **Studi Kasus:** Studi Kasus 1 — Klinik Hewan (`25781020` → digit terakhir `0 mod 5 = 0`)
- **Dokumen Kebutuhan:** [docs/DAFTAR_KEBUTUHAN.md](docs/DAFTAR_KEBUTUHAN.md)
- **Dokumentasi Endpoint API:** [docs/DAFTAR_ENDPOINT.md](docs/DAFTAR_ENDPOINT.md)
- **Berkas SQL:** [database/klinik_hewan.sql](database/klinik_hewan.sql)

---

## Fitur Utama (Sesuai Keputusan Akhir)
1. **Login Khusus Petugas:** Autentikasi berbasis sesi PHP (`HttpOnly`, `SameSite=Lax`) dengan hash bcrypt (tanpa password lemah `klinik123`). Pemilik hewan tidak memiliki akses.
2. **Data Pasien & Pencarian Riwayat:** Pencatatan `nama_hewan`, `jenis`, `umur`, `nama_pemilik`, dan `no_hp` (non-unique untuk mendukung banyak hewan bernama sama seperti "Milo" dan banyak hewan per pemilik). Pencarian lewat nama hewan atau nomor HP menampilkan seluruh riwayat kunjungan termasuk yang berstatus `selesai` dan `batal`.
3. **Antrean Prioritas Darurat + FIFO:** Hanya status `menunggu` dan `diperiksa` yang tampil. Pasien `darurat` naik paling atas, sedangkan `sedang` dan `rendah` mengikuti urutan waktu datang tanpa saling menyalip.
4. **Asisten AI OmniRoute (Server-Side):** Meringkas keluhan panjang menjadi 1–2 kalimat dan mengusulkan urgensi (`rendah`/`sedang`/`darurat`) **tanpa diagnosis dan tanpa menyebut obat**. Keluaran AI wajib ditinjau & bisa diedit sebelum disimpan, serta menyediakan fallback manual penuh bila AI gagal atau lambat.
5. **Audit Tanpa Hapus:** Tidak ada penghapusan fisik kunjungan (`DELETE /api/kunjungan/{id}` ditolak `405`). Kesalahan input ditandai `batal` agar tetap tercatat di riwayat pasien.

---

## Struktur Direktori
```text
UAS_KlinikHewan_25781020/
├── api/                    # Backend REST API PHP 8 (PDO MySQL + OmniRoute proxy)
│   ├── controllers/        # auth, hewan, ai, kunjungan
│   ├── services/           # omniroute.php (server-side cURL + parser + guard)
│   ├── auth.php            # Manajemen sesi petugas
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
├── public/                 # Hasil build UI siap saji + api.php + .htaccess
├── tests/
│   └── api_test.php        # Uji otomatis unit & integrasi API
├── router.php              # Router PHP built-in server (1 server untuk API + UI)
├── .env.example            # Template konfigurasi (tanpa API key asli)
└── .gitignore              # Memastikan .env tidak pernah ter-commit
```

---

## Cara Menjalankan Secara Lokal

### 1. Impor Basis Data MySQL
Pastikan layanan MySQL berjalan (misalnya lewat Laragon/XAMPP), lalu impor skema:
```powershell
Get-Content -Raw database/klinik_hewan.sql | mysql -u root
```

### 2. Siapkan Berkas `.env` (Jangan Di-commit)
Salin `.env.example` menjadi `.env`, lalu isi `OMNIROUTE_API_KEY` dan `OMNIROUTE_MODEL` dari ruang ujian:
```powershell
Copy-Item .env.example .env
```
Isi variabel pada `.env`:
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
Cukup satu perintah (hasil build UI sudah tersedia di folder `public/`):
```powershell
php -S 127.0.0.1:8000 router.php
```
Buka di browser: `http://127.0.0.1:8000`

*(Opsional: jika mengubah kode antarmuka di folder `frontend/`, jalankan `cd frontend; npm install; npm run build` agar hasil build diperbarui ke `public/`.)*

---

## Akun Demo Petugas
Password disimpan sebagai hash bcrypt pada `database/klinik_hewan.sql`:
- **Dokter:** `username`: `steve` · `password`: `VetSteve#2026`
- **Resepsionis:** `username`: `carol` · `password`: `VetCarol#2026`

---

## Pengujian Otomatis
Jalankan server PHP di satu terminal, lalu jalankan skrip pengujian:
```powershell
php tests/api_test.php http://127.0.0.1:8000
```
