# Design Doc: Sistem Manajemen Antrean & Pasien Klinik Hewan

**NIM:** 25781020 (Studi Kasus 1: Klinik Hewan — `kasus1.mp3`)  
**Tanggal:** 20 Desember 2026  
**Status:** Approved

## 1. Intent & Why
Klinik hewan masih mencatat antrean dan riwayat pasien di buku kertas (rawan rusak/tumpah kopi dan menyulitkan pencarian pasien lama). Aplikasi ini menggantikan buku catatan manual bagi **petugas klinik** (resepsionis & dokter) agar pendaftaran hewan, pencarian riwayat, prioritas antrean darurat, serta ringkasan keluhan berbantuan AI berjalan cepat, rapi, dan dapat diaudit.

## 2. Goals, Non-Goals, & Anti-Goals
### Goals (Keputusan Akhir Rekaman)
1. **Akses Petugas Saja:** Login wajib menggunakan `username` + `password` ter-hash bcrypt (bukan `klinik123`). Pemilik hewan tidak memakai aplikasi.
2. **Manajemen Pasien Hewan:** Catat `nama_hewan`, `jenis`, `umur`, `nama_pemilik`, `no_hp`. Pencarian berdasarkan `nama_hewan` atau `no_hp`. Tidak boleh unique pada nama/no_hp karena banyak hewan bernama sama ("Milo" ada 7) dan 1 pemilik bisa punya beberapa hewan.
3. **Riwayat Kunjungan Lengkap:** Tampilkan tanggal, keluhan, ringkasan, urgensi, dan status (`menunggu`, `diperiksa`, `selesai`, `batal`) pada detail hewan.
4. **Antrean Prioritas Darurat + FIFO:** Hanya tampilkan status `menunggu` & `diperiksa`. **Darurat naik paling atas** (FIFO sesama darurat), **selain darurat (`sedang` dan `rendah`) murni urutan datang** — tidak saling menyalip (`ORDER BY (urgensi = 'darurat') DESC, waktu_daftar ASC, id ASC`).
5. **Asisten AI OmniRoute (Human-in-the-Loop):** Ringkas keluhan panjang menjadi 1–2 kalimat dan usulkan urgensi (`rendah`/`sedang`/`darurat`). Dilarang memberi diagnosis dan dilarang menyebut obat. Hasil AI wajib bisa diperiksa & diubah sebelum disimpan. Jika AI gagal/lambat, tampilkan pesan galat jelas dan pendaftaran tetap berjalan manual.
6. **Status Kunjungan & Audit Tanpa Hapus:** Status diubah dari layar antrean (`menunggu`, `diperiksa`, `selesai`, `batal`). Status `selesai` dan `batal` hilang dari antrean aktif, tetap tersimpan di riwayat. **Dilarang ada hapus (`DELETE`) kunjungan**; salah input ditandai `batal`.

### Non-Goals (Keputusan Akhir Menolak/Menunda)
- Pembayaran QR, cetak struk, dan laporan keuangan bulanan (ditolak; tetap pakai mesin kasir).
- Pengiriman pesan WhatsApp otomatis ke pemilik hewan (ditunda ke tahap berikutnya).
- Portal/login pemilik hewan (ditolak).
- Penghapusan fisik data kunjungan (ditolak; diganti status `batal`).

### Anti-Goals
- Menyimpan/mengekspos API key OmniRoute di JavaScript browser atau repositori Git.
- Membiarkan urgensi `sedang` menyalip `rendah` di daftar antrean.
- Menyimpan langsung output AI tanpa review petugas atau memblokir pendaftaran saat AI gagal.
- Memakai password lemah/default `klinik123`.

## 3. Constraints
- Backend: PHP 8.5 + PDO MySQL 8.4 (prepared statements, tanpa framework berat).
- Minimal 5 endpoint API (implementasi: 10 endpoint JSON RESTful).
- Endpoint AI: `https://omni.ib-center.com/v1/chat/completions`, model `bansos.v1.prodi.mi`, API key dari `.env` (di-`.gitignore`).
- Frontend: React + Vite + Tailwind CSS + `framer-motion` + `lucide-react`, dibundle ke `public/` agar berjalan cukup dari 1 server PHP (`php -S 127.0.0.1:8000 -t public` atau Apache/Laragon).
- Visual: `ui-ux-pro-max` (*Caring Teal* `#0D9488`, `#F0FDFA`, `#134E4A`, `#EA580C`, `#DC2626`, *Varela Round* + *Nunito Sans*, `tabular-nums`, WCAG >= 4.5:1) + `anti-slop-design` (tanpa emoji, tanpa blob gelap, hairline bersih, 1-to-3 hierarchy) + `framer-motion-animator` (entrance, hover/tap, stagger list, `AnimatePresence`, `layoutId` tabs, scroll reveal, `useReducedMotion`).

## 4. Approaches Considered
- **Pendekatan A (Dipilih):** Backend PHP + MySQL REST API (`api/`) + Frontend React/Vite/Tailwind/`framer-motion` (`frontend/`) dibundle ke `public/`. Memenuhi syarat PHP+MySQL 1-server sekaligus memakai `framer-motion` asli.
- **Pendekatan B (Ditolak):** Pure PHP + Vanilla JS. Tidak dapat memakai `framer-motion` sesuai permintaan.

## 5. Architecture & Data Model
### Database (`database/klinik_hewan.sql`)
1. `petugas`: `id`, `username` (UNIQUE), `password_hash`, `nama_lengkap`, `peran` (`resepsionis`|`dokter`), `created_at`.
2. `hewan`: `id`, `nama_hewan`, `jenis`, `umur`, `nama_pemilik`, `no_hp`, `created_at` + INDEX `idx_hewan_nama`, `idx_hewan_no_hp`.
3. `kunjungan`: `id`, `hewan_id` (FK), `petugas_id` (FK), `keluhan_asli`, `ringkasan_keluhan`, `urgensi` (`rendah`|`sedang`|`darurat`), `urgensi_ai` (`rendah`|`sedang`|`darurat` NULL), `status` (`menunggu`|`diperiksa`|`selesai`|`batal`), `waktu_daftar`, `updated_at` + INDEX `idx_kunjungan_antrean`.

### API Endpoints (`/api/*`)
1. `POST /api/auth/login`
2. `POST /api/auth/logout`
3. `GET /api/auth/me`
4. `GET /api/hewan?q=`
5. `POST /api/hewan`
6. `GET /api/hewan/{id}`
7. `POST /api/ai/ringkas`
8. `GET /api/antrean`
9. `POST /api/kunjungan`
10. `PATCH /api/kunjungan/{id}/status` (dan `DELETE /api/kunjungan/{id}` -> HTTP `405`)
