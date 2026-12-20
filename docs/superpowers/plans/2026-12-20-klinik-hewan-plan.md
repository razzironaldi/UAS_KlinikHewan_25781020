# Klinik Hewan API & Web App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membangun aplikasi manajemen antrean, data pasien, riwayat kunjungan, dan ringkasan keluhan AI (OmniRoute) untuk Klinik Hewan berbasis PHP 8 + MySQL 8 dengan frontend React + Tailwind + Framer Motion yang dibundle ke `public/`.

**Architecture:** Backend PHP native (`api/`) menangani routing REST JSON, sesi autentikasi petugas, akses MySQL via PDO prepared statements, dan integrasi server-side OmniRoute. Frontend React + Vite + Tailwind + `framer-motion` (`frontend/`) dibundle ke `public/`, dilayani bersama `/api/*` melalui satu front-controller PHP (`public/index.php` + router CLI `router.php`).

**Tech Stack:** PHP 8.5 (PDO, cURL), MySQL 8.4, React 19, Vite, Tailwind CSS, `framer-motion`, `lucide-react`.

**Spec:** `docs/superpowers/specs/2026-12-20-klinik-hewan-design.md`

## Global Constraints
- API key OmniRoute hanya di `.env` (terdaftar di `.gitignore`), tidak pernah dikirim ke browser atau di-commit ke Git.
- Urutan antrean aktif (`menunggu`, `diperiksa`): `ORDER BY (urgensi = 'darurat') DESC, waktu_daftar ASC, id ASC` (`sedang` tidak boleh menyalip `rendah`).
- Data kunjungan tidak boleh dihapus (`DELETE /api/kunjungan/{id}` mengembalikan HTTP `405`).
- Output AI hanya usulan (wajib editable sebelum simpan), tanpa diagnosis dan tanpa nama obat, dengan fallback manual jika AI gagal/timeout.
- Password akun petugas di-hash bcrypt, dilarang memakai `klinik123`.
- UI memenuhi `ui-ux-pro-max` (*Caring Teal*, kontras >= 4.5:1, inline + focusable error summary, ARIA), `anti-slop-design` (tanpa emoji, hairline bersih), dan `framer-motion-animator` (entrance, hover/tap, stagger, `AnimatePresence`, `layoutId`, scroll reveal, `useReducedMotion`).

## Review Focus
1. **Urgensi `sedang` vs `rendah` FIFO:** Kunjungan `rendah` yang datang lebih dulu dari `sedang` harus tetap di atas `sedang`, sedangkan `darurat` yang datang belakangan naik paling atas.
2. **Nama hewan kembar & 1 pemilik banyak hewan:** Dua hewan bernama `"Milo"` dengan `no_hp` berbeda serta 2 hewan berbeda dengan `no_hp` sama harus dapat didaftarkan dan dicari tanpa konflik unique.
3. **AI gagal / timeout / output non-JSON / mengandung diagnosis:** Ketika OmniRoute timeout/error atau mengembalikan teks kotor, `POST /api/ai/ringkas` mengembalikan error terstruktur tanpa crash, dan `POST /api/kunjungan` tetap sukses secara manual.
4. **Larangan hapus kunjungan & proteksi sesi:** Request tanpa sesi ke `/api/hewan`, `/api/antrean`, `/api/kunjungan`, `/api/ai/ringkas` wajib ditolak `401`; `DELETE /api/kunjungan/{id}` wajib ditolak `405`.
5. **Validasi status & riwayat audit:** Mengubah status kunjungan ke `selesai` atau `batal` menghilangkannya dari `GET /api/antrean`, namun tetap muncul lengkap di `GET /api/hewan/{id}`.

---

### Task 1: Skema MySQL, Seed Aman, & Utilitas PHP Inti
**Files:**
- Create: `database/klinik_hewan.sql`
- Create: `api/env.php`
- Create: `api/db.php`
- Create: `api/http.php`
- Create: `api/auth.php`

**Interfaces:**
- Produces:
  - `load_env(string $path): void` & `env_get(string $key, ?string $default = null): ?string`
  - `get_pdo(): PDO`
  - `json_response(int $status, array $payload): never`
  - `read_json_body(): array`
  - `start_app_session(): void`, `current_petugas(): ?array`, `require_petugas(): array`

- [ ] **Step 1:** Tulis `database/klinik_hewan.sql` (CREATE DATABASE IF NOT EXISTS `klinik_hewan`, tabel `petugas`, `hewan`, `kunjungan`, index, dan seed 2 petugas dengan hash bcrypt aman + data awal demo beberapa hewan termasuk 2 "Milo" dan beberapa kunjungan contoh).
- [ ] **Step 2:** Import `database/klinik_hewan.sql` ke MySQL lokal dan verifikasi jumlah tabel serta baris seed.
- [ ] **Step 3:** Implementasikan `api/env.php`, `api/db.php`, `api/http.php`, dan `api/auth.php` (cookie HttpOnly, SameSite=Lax, `session_regenerate_id(true)` saat login, validasi input helper).

### Task 2: Endpoint Auth, Pasien Hewan, OmniRoute AI, Antrean, & Kunjungan
**Files:**
- Create: `api/services/omniroute.php`
- Create: `api/controllers/auth_controller.php`
- Create: `api/controllers/hewan_controller.php`
- Create: `api/controllers/ai_controller.php`
- Create: `api/controllers/kunjungan_controller.php`
- Create: `api/router.php`
- Create: `public/api.php`
- Create: `public/.htaccess`
- Create: `router.php` (untuk PHP built-in server)
- Create: `tests/api_test.php`

**Interfaces:**
- Consumes: `api/env.php`, `api/db.php`, `api/http.php`, `api/auth.php`
- Produces:
  - `omniroute_summarize_complaint(string $keluhan, ?string $jenis, ?string $umur, ?callable $httpClient = null): array`
  - 10 REST endpoints di bawah `/api/*` + penolakan `405` untuk `DELETE /api/kunjungan/{id}`.

- [ ] **Step 1:** Tulis `api/services/omniroute.php` dengan system prompt ketat (ringkas 1–2 kalimat, urgensi `rendah`/`sedang`/`darurat`, larangan diagnosis & obat, format JSON, sanitasi markdown fence, guard filter kata obat/diagnosis opsional, timeout cURL, injectable `$httpClient` untuk unit test tanpa habiskan kuota).
- [ ] **Step 2:** Implementasikan seluruh controller (`auth`, `hewan`, `ai`, `kunjungan`) dan `api/router.php` + `router.php` + `public/.htaccess`.
- [ ] **Step 3:** Tulis dan jalankan `tests/api_test.php` yang menguji seluruh Review Focus: auth `401`/login/logout, nama kembar "Milo" & pencarian `nama_hewan`/`no_hp`, urutan antrean (`darurat` > `rendah` datang dulu > `sedang` datang belakangan), update status `menunggu` -> `diperiksa` -> `selesai`/`batal`, `DELETE` -> `405`, riwayat pasien tetap menyimpan `batal` & `selesai`, serta unit test OmniRoute parser + fallback saat error/timeout.

### Task 3: Frontend React + Tailwind + Framer Motion (Bundled ke `public/`)
**Files:**
- Create: `frontend/package.json`, `frontend/vite.config.js`, `frontend/index.html`, `frontend/tailwind.config.js`, `frontend/postcss.config.js`
- Create: `frontend/src/index.css`
- Create: `frontend/src/lib/api.js`, `frontend/src/lib/motion.js`
- Create: `frontend/src/components/LoginView.jsx`
- Create: `frontend/src/components/QueuePanel.jsx`
- Create: `frontend/src/components/VisitFormModal.jsx`
- Create: `frontend/src/components/PatientsPanel.jsx`
- Create: `frontend/src/components/PatientDetailDrawer.jsx`
- Create: `frontend/src/App.jsx`, `frontend/src/main.jsx`

**Interfaces:**
- Consumes: 10 endpoints `/api/*` (via `fetch` dengan `credentials: 'same-origin'`).
- Produces: Static production build di `public/` (`public/index.html`, `public/assets/*`).

- [ ] **Step 1:** Scaffold project Vite + React + Tailwind + `framer-motion` + `lucide-react` di `frontend/`, konfigurasi `vite.config.js` agar `build.outDir = '../public'` (`emptyOutDir: false` supaya `api.php` & `.htaccess` di `public/` tetap utuh) dan dev proxy `/api`.
- [ ] **Step 2:** Implementasikan token visual `ui-ux-pro-max` + `anti-slop-design` (*Caring Teal*, *Varela Round* + *Nunito Sans*, `tabular-nums`, kontras >= 4.5:1, zero emoji, hairline dividers, accessible focusable error summary + inline errors).
- [ ] **Step 3:** Implementasikan komponen dengan `framer-motion`: entrance & stagger antrean, hover/tap spring pada tombol aksi, `layoutId` tab navigasi, `AnimatePresence` modal/drawer/alert, scroll-triggered reveal pada daftar riwayat/pasien, serta `<MotionConfig reducedMotion="user">` + `useReducedMotion`.
- [ ] **Step 4:** Jalankan `npm run build` dan pastikan output ter-generate bersih di `public/` tanpa error.

### Task 4: Dokumentasi Pengumpulan UAP & Verifikasi Menyeluruh
**Files:**
- Create: `docs/DAFTAR_KEBUTUHAN.md`
- Create: `docs/DAFTAR_ENDPOINT.md`
- Create: `README.md`

- [ ] **Step 1:** Susun `docs/DAFTAR_KEBUTUHAN.md` (kebutuhan fungsional, non-fungsional, aturan bisnis keputusan akhir, dan tabel fitur ditolak/ditunda beserta alasannya).
- [ ] **Step 2:** Susun `docs/DAFTAR_ENDPOINT.md` (semua 10 endpoint: metode, alamat, autentikasi, fungsi, contoh request JSON & contoh response sukses/galat aktual).
- [ ] **Step 3:** Susun `README.md` (ringkasan proyek, arsitektur, cara instalasi lokal `.env` & import `.sql`, kredensial demo petugas aman, cara menjalankan server PHP, dan catatan keamanan).
- [ ] **Step 4:** Jalankan verifikasi penuh (`verification-before-completion`):
  1. Uji otomatis seluruh endpoint terhadap server PHP + MySQL nyata (`php tests/api_test.php`).
  2. Uji live OmniRoute 1 kali melalui `POST /api/ai/ringkas` (verifikasi 1–2 kalimat, urgensi valid, tanpa diagnosis/obat).
  3. Uji fallback manual saat AI tidak tersedia.
  4. Uji UI di browser (`browser` subagent / cek HTTP & DOM) pada server PHP `http://127.0.0.1:8000` (login, antrean prioritas, pendaftaran kunjungan + AI review/edit, pencarian pasien + riwayat, batal/selesai).
  5. Audit Git & keamanan (`git status`, scan tidak ada API key di file ter-track, `.env` terabaikan).
  6. Commit rapi di Git lokal.
