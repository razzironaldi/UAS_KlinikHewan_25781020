# Daftar Endpoint API — Klinik Hewan

**Base URL Lokal:** `http://127.0.0.1:8000` (via `php -S 127.0.0.1:8000 router.php`)  
**Format Pertukaran Data:** `application/json; charset=utf-8`  
**Autentikasi:** Cookie sesi PHP (`HttpOnly`, `SameSite=Lax`). Seluruh endpoint selain `POST /api/auth/login` dan `POST /api/auth/logout` mengembalikan `401 Unauthorized` jika belum login.

---

## Ringkasan Endpoint (10 Endpoint + 1 Penolakan Audit)

| No | Metode | Alamat | Auth | Fungsi |
|---|---|---|---|---|
| 1 | `POST` | `/api/auth/login` | Publik | Login petugas klinik dan membuat sesi |
| 2 | `POST` | `/api/auth/logout` | Sesi | Keluar dan menghapus sesi petugas |
| 3 | `GET` | `/api/auth/me` | Sesi | Mengambil profil petugas yang sedang login |
| 4 | `GET` | `/api/hewan` | Sesi | Daftar pasien hewan atau pencarian via nama hewan / nomor HP (`?q=...`) |
| 5 | `POST` | `/api/hewan` | Sesi | Menambahkan data pasien hewan baru |
| 6 | `GET` | `/api/hewan/{id}` | Sesi | Detail pasien hewan beserta seluruh riwayat kunjungannya (`selesai` & `batal` tetap tampil) |
| 7 | `POST` | `/api/ai/ringkas` | Sesi | Memanggil OmniRoute (server-side) untuk meringkas keluhan 1–2 kalimat & mengusulkan urgensi tanpa diagnosis/obat |
| 8 | `GET` | `/api/antrean` | Sesi | Daftar antrean aktif (`menunggu` & `diperiksa`) urut `darurat` paling atas, sisanya FIFO waktu datang |
| 9 | `POST` | `/api/kunjungan` | Sesi | Menyimpan pendaftaran kunjungan baru setelah ditinjau/diedit petugas atau diisi manual |
| 10 | `PATCH` | `/api/kunjungan/{id}/status` | Sesi | Mengubah status kunjungan (`menunggu`, `diperiksa`, `selesai`, `batal`) |
| — | `DELETE` | `/api/kunjungan/{id}` | Sesi | **Ditolak (`405`)** sesuai aturan audit — kunjungan tidak boleh dihapus, gunakan status `batal` |

---

## Rincian Request & Response

### 1. `POST /api/auth/login`
**Fungsi:** Memverifikasi `username` dan `password` petugas terhadap hash bcrypt di tabel `petugas`.

**Contoh Permintaan:**
```json
{
  "username": "steve",
  "password": "VetSteve#2026"
}
```

**Contoh Jawaban (`200 OK`):**
```json
{
  "status": "ok",
  "message": "Login berhasil.",
  "data": {
    "petugas": {
      "id": 1,
      "username": "steve",
      "nama_lengkap": "drh. Steve Wijaya",
      "peran": "dokter"
    }
  }
}
```

**Contoh Galat (`401 Unauthorized`):**
```json
{
  "status": "error",
  "error": "Nama pengguna atau kata sandi salah."
}
```

---

### 2. `POST /api/auth/logout`
**Fungsi:** Menghancurkan sesi dan mencabut cookie sesi petugas aktif.

**Contoh Permintaan:** *(body kosong)*

**Contoh Jawaban (`200 OK`):**
```json
{
  "status": "ok",
  "message": "Logout berhasil."
}
```

---

### 3. `GET /api/auth/me`
**Fungsi:** Mengecek sesi petugas yang sedang aktif.

**Contoh Jawaban (`200 OK`):**
```json
{
  "status": "ok",
  "data": {
    "petugas": {
      "id": 1,
      "username": "steve",
      "nama_lengkap": "drh. Steve Wijaya",
      "peran": "dokter"
    }
  }
}
```

---

### 4. `GET /api/hewan?q={kata_kunci}`
**Fungsi:** Menampilkan daftar pasien hewan atau mencari pasien berdasarkan `nama_hewan`, `no_hp` pemilik, maupun `nama_pemilik`.

**Contoh Permintaan:** `GET /api/hewan?q=Milo`

**Contoh Jawaban (`200 OK`):**
```json
{
  "status": "ok",
  "query": "Milo",
  "total": 2,
  "data": [
    {
      "id": 2,
      "nama_hewan": "Milo",
      "jenis": "Kucing",
      "umur": "1 tahun 4 bulan",
      "nama_pemilik": "Budi Santoso",
      "no_hp": "081369004455",
      "created_at": "2026-12-20 14:47:27",
      "total_kunjungan": 1,
      "kunjungan_terakhir": "2026-12-15 14:47:27"
    },
    {
      "id": 3,
      "nama_hewan": "Milo",
      "jenis": "Anjing",
      "umur": "3 tahun",
      "nama_pemilik": "Rendra Pratama",
      "no_hp": "085279008899",
      "created_at": "2026-12-20 14:47:27",
      "total_kunjungan": 0,
      "kunjungan_terakhir": null
    }
  ]
}
```

---

### 5. `POST /api/hewan`
**Fungsi:** Mendaftarkan data hewan baru ke basis data.

**Contoh Permintaan:**
```json
{
  "nama_hewan": "Luna",
  "jenis": "Kucing",
  "umur": "10 bulan",
  "nama_pemilik": "Ayu Lestari",
  "no_hp": "081278901234"
}
```

**Contoh Jawaban (`201 Created`):**
```json
{
  "status": "ok",
  "message": "Data hewan berhasil disimpan.",
  "data": {
    "id": 6,
    "nama_hewan": "Luna",
    "jenis": "Kucing",
    "umur": "10 bulan",
    "nama_pemilik": "Ayu Lestari",
    "no_hp": "081278901234",
    "created_at": "2026-12-20 15:02:11"
  }
}
```

**Contoh Galat Validasi (`400 Bad Request`):**
```json
{
  "status": "error",
  "error": "Data hewan belum valid. Periksa kolom yang ditandai.",
  "fields": {
    "nama_hewan": "Nama hewan wajib diisi (maksimal 100 karakter).",
    "no_hp": "Nomor HP pemilik wajib diisi (8–16 digit angka)."
  }
}
```

---

### 6. `GET /api/hewan/{id}`
**Fungsi:** Mengambil profil lengkap satu hewan dan seluruh riwayat kunjungannya (termasuk kunjungan berstatus `selesai` dan `batal`).

**Contoh Permintaan:** `GET /api/hewan/1`

**Contoh Jawaban (`200 OK`):**
```json
{
  "status": "ok",
  "data": {
    "hewan": {
      "id": 1,
      "nama_hewan": "Mochi",
      "jenis": "Kucing",
      "umur": "2 tahun",
      "nama_pemilik": "Dina Permata",
      "no_hp": "081271001122",
      "created_at": "2026-12-20 14:47:27"
    },
    "riwayat_kunjungan": [
      {
        "id": 4,
        "hewan_id": 1,
        "keluhan_asli": "Dok, si Mochi dari kemarin lemes, tadi pagi muntah sekali setelah makan ikan tetangga.",
        "ringkasan_keluhan": "Kucing tampak lemas sejak kemarin dan sempat muntah satu kali pagi ini setelah memakan ikan.",
        "urgensi": "sedang",
        "urgensi_ai": "sedang",
        "status": "menunggu",
        "waktu_daftar": "2026-12-20 14:27:27",
        "updated_at": "2026-12-20 14:47:27",
        "petugas_nama": "Carol Pratiwi"
      },
      {
        "id": 1,
        "hewan_id": 1,
        "keluhan_asli": "Mochi sudah dua hari tidak mau makan kering, lebih banyak tidur di pojok ruangan.",
        "ringkasan_keluhan": "Kucing kehilangan nafsu makan selama dua hari dan tampak lesu.",
        "urgensi": "sedang",
        "urgensi_ai": "sedang",
        "status": "selesai",
        "waktu_daftar": "2026-12-06 14:47:27",
        "updated_at": "2026-12-20 14:47:27",
        "petugas_nama": "Carol Pratiwi"
      }
    ]
  }
}
```

---

### 7. `POST /api/ai/ringkas`
**Fungsi:** Memanggil OmniRoute (`https://omni.ib-center.com/v1/chat/completions`) dari sisi server PHP untuk meringkas keluhan panjang menjadi 1–2 kalimat dan mengusulkan tingkat urgensi (`rendah`, `sedang`, atau `darurat`) **tanpa diagnosis dan tanpa menyebut obat**. Hasil tidak otomatis disimpan ke basis data.

**Contoh Permintaan:**
```json
{
  "keluhan": "Dok, si Mochi dari kemarin lemas, tadi pagi muntah sekali, tapi dia habis makan ikan tetangga.",
  "jenis": "Kucing",
  "umur": "2 tahun"
}
```

**Contoh Jawaban (`200 OK`):**
```json
{
  "status": "ok",
  "data": {
    "ringkasan": "Kucing tampak lemas sejak kemarin dan muntah satu kali pagi ini setelah memakan ikan.",
    "urgensi": "sedang",
    "model": "bansos.v1.prodi.mi",
    "catatan": "Hasil ini hanya usulan AI (tanpa diagnosis maupun obat). Periksa dan ubah bila perlu sebelum disimpan."
  }
}
```

**Contoh Jawaban Fallback saat AI Gagal / Timeout (`503` / `504`):**
```json
{
  "status": "error",
  "fallback_manual": true,
  "error": "Layanan AI terlalu lambat merespons (timeout). Silakan isi ringkasan dan pilih urgensi secara manual."
}
```

---

### 8. `GET /api/antrean`
**Fungsi:** Mengambil daftar antrean aktif (`menunggu` dan `diperiksa`) dengan aturan prioritas: `darurat` paling atas, lalu `sedang` dan `rendah` urut waktu datang (`waktu_daftar ASC, id ASC`) tanpa saling menyalip.

**Contoh Jawaban (`200 OK`):**
```json
{
  "status": "ok",
  "ringkasan": {
    "total_aktif": 3,
    "darurat": 1,
    "menunggu": 3,
    "diperiksa": 0
  },
  "data": [
    {
      "id": 5,
      "hewan_id": 5,
      "nomor_antrean": 1,
      "nama_hewan": "Rocky",
      "jenis": "Anjing",
      "umur": "4 tahun",
      "nama_pemilik": "Sinta Wulandari",
      "no_hp": "082182003344",
      "keluhan_asli": "Anjing tiba-tiba kejang selama hampir dua menit di rumah, napas cepat dan sulit berdiri.",
      "ringkasan_keluhan": "Anjing mengalami kejang mendadak sekitar dua menit disertai napas cepat dan kesulitan berdiri.",
      "urgensi": "darurat",
      "urgensi_ai": "darurat",
      "status": "menunggu",
      "waktu_daftar": "2026-12-20 14:37:27",
      "petugas_nama": "Carol Pratiwi"
    }
  ]
}
```

---

### 9. `POST /api/kunjungan`
**Fungsi:** Menyimpan pendaftaran kunjungan baru ke basis data dengan status awal `menunggu`, setelah petugas meninjau/mengubah usulan AI atau mengisi manual.

**Contoh Permintaan:**
```json
{
  "hewan_id": 1,
  "keluhan_asli": "Dok, si Mochi dari kemarin lemas, tadi pagi muntah sekali setelah makan ikan tetangga.",
  "ringkasan_keluhan": "Kucing lemas sejak kemarin dan muntah sekali pagi ini setelah makan ikan.",
  "urgensi": "sedang",
  "urgensi_ai": "sedang"
}
```

**Contoh Jawaban (`201 Created`):**
```json
{
  "status": "ok",
  "message": "Kunjungan berhasil didaftarkan ke antrean.",
  "data": {
    "id": 6,
    "hewan_id": 1,
    "keluhan_asli": "Dok, si Mochi dari kemarin lemas, tadi pagi muntah sekali setelah makan ikan tetangga.",
    "ringkasan_keluhan": "Kucing lemas sejak kemarin dan muntah sekali pagi ini setelah makan ikan.",
    "urgensi": "sedang",
    "urgensi_ai": "sedang",
    "status": "menunggu",
    "waktu_daftar": "2026-12-20 15:08:10",
    "nama_hewan": "Mochi",
    "jenis": "Kucing",
    "umur": "2 tahun",
    "nama_pemilik": "Dina Permata",
    "no_hp": "081271001122",
    "petugas_nama": "drh. Steve Wijaya"
  }
}
```

---

### 10. `PATCH /api/kunjungan/{id}/status`
**Fungsi:** Mengubah status kunjungan dari layar antrean (`menunggu`, `diperiksa`, `selesai`, atau `batal`). Status `selesai` dan `batal` otomatis tidak lagi muncul di `GET /api/antrean`, namun tetap tersimpan di riwayat pasien.

**Contoh Permintaan:** `PATCH /api/kunjungan/6/status`
```json
{
  "status": "diperiksa"
}
```

**Contoh Jawaban (`200 OK`):**
```json
{
  "status": "ok",
  "message": "Status kunjungan diperbarui menjadi diperiksa.",
  "data": {
    "id": 6,
    "hewan_id": 1,
    "status": "diperiksa",
    "urgensi": "sedang",
    "nama_hewan": "Mochi"
  }
}
```

---

### Penolakan Audit: `DELETE /api/kunjungan/{id}`
**Fungsi:** Menegakkan aturan keputusan akhir bahwa data kunjungan tidak boleh dihapus.

**Contoh Jawaban (`405 Method Not Allowed`):**
```json
{
  "status": "error",
  "error": "Data kunjungan tidak dapat dihapus demi menjaga riwayat klinik. Tandai kunjungan sebagai batal melalui PATCH /api/kunjungan/{id}/status."
}
```
