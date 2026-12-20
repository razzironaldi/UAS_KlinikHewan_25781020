# Daftar Kebutuhan Aplikasi — Sistem Manajemen Antrean & Pasien Klinik Hewan

**Mata Kuliah:** Pemrograman API (PMI 1326) — Ujian Akhir Praktikum  
**Mahasiswa:** Razzi Ronaldi (NPM `25781020`)  
**Studi Kasus:** Studi Kasus 1 — Klinik Hewan (`25781020` → digit terakhir `0 mod 5 = 0` → `kasus1.mp3`)

---

## 1. Latar Belakang Masalah
Dari percakapan pengembang dengan tim klinik hewan, seluruh antrean dan catatan riwayat pasien sebelumnya masih dicatat di buku kertas (rawan rusak/ketumpahan kopi). Saat pasien lama datang kembali, petugas harus membongkar lemari untuk mencari catatan penyakit terdahulu, dan antrean pasien darurat hanya dikomunikasikan secara lisan sehingga sering terlewat.

---

## 2. Pengguna Sistem (Keputusan Akhir)
- **Pengguna yang diizinkan:** Hanya **petugas klinik** (resepsionis dan dokter hewan) yang wajib masuk menggunakan nama pengguna dan kata sandi.
- **Bukan pengguna:** **Pemilik hewan tidak menggunakan aplikasi ini** (tidak ada halaman login atau pendaftaran untuk pemilik).

---

## 3. Kebutuhan Fungsional (Keputusan Akhir)

| Kode | Kebutuhan | Rincian & Aturan Bisnis Final |
|---|---|---|
| **KF-01** | **Autentikasi Petugas** | Petugas masuk menggunakan `username` dan `password` dan dapat keluar (`logout`). Seluruh halaman operasional dan endpoint data/AI hanya dapat diakses setelah login. |
| **KF-02** | **Pencatatan Data Hewan (Pasien)** | Sistem menyimpan: `nama_hewan`, `jenis` (kucing, anjing, kelinci, dll.), `umur`, `nama_pemilik`, dan `no_hp` pemilik. Nama hewan maupun nomor HP **tidak bersifat unik** karena banyak hewan memiliki nama sama (mis. "Milo") dan satu pemilik dapat memiliki lebih dari satu hewan. |
| **KF-03** | **Pencarian Pasien Lama** | Petugas dapat mencari pasien lama berdasarkan **nama hewan** maupun **nomor HP pemilik** (untuk mengatasi pemilik yang lupa nama hewan yang dulu didaftarkan dan membedakan hewan bernama sama). |
| **KF-04** | **Riwayat Kunjungan Pasien** | Saat detail pasien dibuka, sistem menampilkan seluruh riwayat kunjungannya secara kronologis: tanggal kunjungan, keluhan asli, ringkasan keluhan, tingkat urgensi, petugas pencatat, dan status akhir (termasuk `selesai` dan `batal`). |
| **KF-05** | **Pendaftaran Kunjungan** | Petugas memilih pasien lama (atau mendaftarkan hewan baru lebih dulu), mencatat keluhan mentah dari pemilik, menentukan ringkasan keluhan serta tingkat urgensi (`rendah`, `sedang`, atau `darurat`), lalu menyimpannya ke antrean dengan status awal `menunggu`. |
| **KF-06** | **Asisten AI Ringkasan & Usulan Urgensi (OmniRoute)** | Dari teks keluhan panjang pemilik, petugas dapat meminta AI (melalui endpoint server PHP ke `https://omni.ib-center.com/v1/chat/completions`) untuk: (1) meringkas keluhan menjadi **1–2 kalimat**, dan (2) mengusulkan tingkat urgensi (`rendah`, `sedang`, atau `darurat`). **Batasan wajib:** AI dilarang memberikan diagnosis penyakit dan dilarang menyebut/menyarankan obat; keluaran AI hanya berupa **usulan** yang wajib dapat diperiksa dan diubah manual oleh petugas/dokter sebelum disimpan. |
| **KF-07** | **Fallback Manual saat AI Gagal** | Jika layanan AI gagal, lambat (timeout), kuota penuh (429), atau koneksi terputus, sistem menampilkan pesan galat yang jelas dan **tidak menghentikan pendaftaran** — petugas tetap dapat mengisi ringkasan dan memilih tingkat urgensi secara manual. |
| **KF-08** | **Tampilan & Urutan Prioritas Antrean** | Layar antrean hanya menampilkan kunjungan aktif berstatus `menunggu` dan `diperiksa`. **Aturan pengurutan final:** pasien berstatus urgensi **`darurat` naik paling atas** (sesama darurat urut waktu datang), sedangkan **selain darurat (`sedang` dan `rendah`) murni mengikuti urutan waktu datang (FIFO) dan tidak saling menyalip**. |
| **KF-09** | **Perubahan Status & Pembatalan tanpa Hapus** | Petugas/dokter dapat mengubah status kunjungan langsung dari layar antrean (`menunggu`, `diperiksa`, `selesai`, `batal`). Kunjungan berstatus `selesai` atau `batal` otomatis tidak tampil di antrean aktif tetapi tetap tersimpan di riwayat pasien. **Tidak ada fitur hapus kunjungan** — kesalahan input ditandai `batal` agar jejak riwayat audit tetap utuh. |

---

## 4. Kebutuhan Non-Fungsional

| Kode | Aspek | Kriteria Implementasi |
|---|---|---|
| **KNF-01** | **Keamanan Kredensial AI** | API key OmniRoute hanya dibaca di kode server PHP melalui berkas `.env` lokal yang masuk `.gitignore`; tidak pernah ditempatkan di JavaScript browser atau ikut di-commit ke repositori Git. |
| **KNF-02** | **Keamanan Login & Sesi** | Kata sandi petugas di-hash menggunakan `password_hash()` (bcrypt) dan tidak menggunakan kata sandi lemah seperti `klinik123`. Sesi menggunakan cookie `HttpOnly`, `SameSite=Lax`, dan `session_regenerate_id(true)` saat login. |
| **KNF-03** | **Keamanan Basis Data & Validasi** | Semua kueri MySQL menggunakan PDO *prepared statements*. Semua masukan divalidasi di sisi server (kolom wajib, panjang teks, daftar nilai `enum`, validasi relasi `hewan_id`) dengan kode status HTTP yang sesuai. |
| **KNF-04** | **Integritas Jejak Audit** | Endpoint `DELETE /api/kunjungan/{id}` ditolak secara eksplisit (`HTTP 405 Method Not Allowed`) serta relasi basis data memakai `ON DELETE RESTRICT`. |
| **KNF-05** | **Keandalan Layanan Eksternal** | Permintaan cURL ke OmniRoute dibatasi timeout (`CURLOPT_CONNECTTIMEOUT` & `CURLOPT_TIMEOUT`), respons JSON disanitasi dan divalidasi enum-nya sebelum dikirim ke antarmuka. |
| **KNF-06** | **Usabilitas & Aksesibilitas** | Antarmuka responsif, kontras warna >= 4.5:1, urgensi ditandai kombinasi warna + ikon + label teks, validasi formulir menyediakan ringkasan galat berfokus (*focusable error summary*) + galat per kolom, serta menghormati `prefers-reduced-motion`. |

---

## 5. Fitur di Luar Cakupan (Ditolak atau Ditunda pada Keputusan Akhir)

Tidak semua ide yang sempat muncul dalam percakapan diimplementasikan. Berikut daftar fitur yang **secara eksplisit dikecualikan** sesuai keputusan akhir tim klinik:

| Ide yang Sempat Disebut | Keputusan Akhir | Alasan dari Rekaman |
|---|---|---|
| **Pembayaran QR, cetak struk, & laporan keuangan bulanan** | **Ditolak (Tidak dibuat)** | Diusulkan Carol, namun ditolak karena keuangan klinik masih menggunakan mesin kasir yang ada; pembayaran tidak masuk ke aplikasi ini. |
| **Notifikasi WhatsApp otomatis ke pemilik hewan** | **Ditunda (Tahap berikut)** | Membutuhkan layanan tambahan; tim memutuskan ditunda untuk tahap pengembangan berikutnya. |
| **Hapus (DELETE) data kunjungan jika salah input** | **Ditolak (Diganti status `batal`)** | Awalnya sempat disetujui lalu langsung diralat karena pernah ada pemilik menyangkal pernah datang; kunjungan wajib tetap tersimpan di riwayat dengan status `batal`. |
| **Akses / akun untuk pemilik hewan** | **Ditolak (Tidak dibuat)** | Aplikasi hanya digunakan oleh petugas klinik; pemilik hewan tidak ikut memakai aplikasi. |
| **Prioritas 3 tingkat ketat (`darurat > sedang > rendah`)** | **Ditolak (Diganti 2 kelompok)** | Keputusan akhir menegaskan `darurat` paling atas, sedangkan `sedang` dan `rendah` **jangan saling menyalip** (tetap urutan kedatangan). |
| **Diagnosis otomatis atau rekomendasi obat oleh AI** | **Ditolak (Dilarang keras)** | Dokter menegaskan AI tidak boleh memberi diagnosis maupun menyebut obat; keputusan klinis sepenuhnya wewenang dokter. |
