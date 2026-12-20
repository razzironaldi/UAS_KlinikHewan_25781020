-- ============================================================================
-- Basis Data: Sistem Manajemen Antrean & Pasien Klinik Hewan
-- Studi Kasus 1 (NPM 25781020) - UAP Pemrograman API (PMI 1326)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `klinik_hewan`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `klinik_hewan`;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS `kunjungan`;
DROP TABLE IF EXISTS `hewan`;
DROP TABLE IF EXISTS `petugas`;
SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- Tabel 1: petugas (hanya petugas klinik yang boleh masuk aplikasi)
-- ----------------------------------------------------------------------------
CREATE TABLE `petugas` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(50) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `nama_lengkap` VARCHAR(100) NOT NULL,
  `peran` ENUM('resepsionis', 'dokter') NOT NULL DEFAULT 'resepsionis',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_petugas_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Tabel 2: hewan (nama_hewan dan no_hp sengaja TIDAK unique:
-- banyak hewan bernama sama seperti "Milo", dan 1 pemilik bisa punya >1 hewan)
-- ----------------------------------------------------------------------------
CREATE TABLE `hewan` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nama_hewan` VARCHAR(100) NOT NULL,
  `jenis` VARCHAR(60) NOT NULL,
  `umur` VARCHAR(50) NOT NULL,
  `nama_pemilik` VARCHAR(100) NOT NULL,
  `no_hp` VARCHAR(25) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_hewan_nama` (`nama_hewan`),
  KEY `idx_hewan_no_hp` (`no_hp`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Tabel 3: kunjungan (tidak pernah dihapus; salah input ditandai status 'batal')
-- ----------------------------------------------------------------------------
CREATE TABLE `kunjungan` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `hewan_id` INT UNSIGNED NOT NULL,
  `petugas_id` INT UNSIGNED NOT NULL,
  `keluhan_asli` TEXT NOT NULL,
  `ringkasan_keluhan` VARCHAR(500) NOT NULL,
  `urgensi` ENUM('rendah', 'sedang', 'darurat') NOT NULL DEFAULT 'rendah',
  `urgensi_ai` ENUM('rendah', 'sedang', 'darurat') NULL DEFAULT NULL,
  `status` ENUM('menunggu', 'diperiksa', 'selesai', 'batal') NOT NULL DEFAULT 'menunggu',
  `waktu_daftar` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_kunjungan_hewan` (`hewan_id`, `waktu_daftar`),
  KEY `idx_kunjungan_antrean` (`status`, `urgensi`, `waktu_daftar`),
  CONSTRAINT `fk_kunjungan_hewan`
    FOREIGN KEY (`hewan_id`) REFERENCES `hewan` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_kunjungan_petugas`
    FOREIGN KEY (`petugas_id`) REFERENCES `petugas` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Seed Petugas (password bcrypt aman, bukan 'klinik123')
-- Akun demo:
--   steve / VetSteve#2026 (dokter)
--   carol / VetCarol#2026 (resepsionis)
-- ----------------------------------------------------------------------------
INSERT INTO `petugas` (`username`, `password_hash`, `nama_lengkap`, `peran`) VALUES
  ('steve', '$2y$12$io0mBtSo2utAcolYpa0R/OiW1maN8plEt7gz7F7JI0jB6B46C/Xle', 'drh. Steve Wijaya', 'dokter'),
  ('carol', '$2y$12$iCVj7snWNrCxNWhcqj8SLucJXITRUAhoAgVs..1Zf3R2Zq0XtX4CW', 'Carol Pratiwi', 'resepsionis');

-- ----------------------------------------------------------------------------
-- Seed Data Hewan Contoh
-- ----------------------------------------------------------------------------
INSERT INTO `hewan` (`nama_hewan`, `jenis`, `umur`, `nama_pemilik`, `no_hp`) VALUES
  ('Mochi', 'Kucing', '2 tahun', 'Dina Permata', '081271001122'),
  ('Milo', 'Kucing', '1 tahun 4 bulan', 'Budi Santoso', '081369004455'),
  ('Milo', 'Anjing', '3 tahun', 'Rendra Pratama', '085279008899'),
  ('Coco', 'Kelinci', '8 bulan', 'Dina Permata', '081271001122'),
  ('Rocky', 'Anjing', '4 tahun', 'Sinta Wulandari', '082182003344');

-- ----------------------------------------------------------------------------
-- Seed Kunjungan Contoh (termasuk riwayat selesai & batal serta antrean aktif
-- yang langsung memperlihatkan aturan: darurat paling atas, sedang & rendah FIFO)
-- ----------------------------------------------------------------------------
INSERT INTO `kunjungan`
  (`hewan_id`, `petugas_id`, `keluhan_asli`, `ringkasan_keluhan`, `urgensi`, `urgensi_ai`, `status`, `waktu_daftar`)
VALUES
  -- Riwayat lama (tidak tampil di antrean aktif, tampil di riwayat pasien)
  (1, 2, 'Mochi sudah dua hari tidak mau makan kering, lebih banyak tidur di pojok ruangan.',
   'Kucing kehilangan nafsu makan selama dua hari dan tampak lesu.', 'sedang', 'sedang', 'selesai',
   DATE_SUB(NOW(), INTERVAL 14 DAY)),
  (2, 2, 'Salah input pasien, pemilik sebenarnya mendaftarkan hewan lain.',
   'Pendaftaran dibatalkan karena kekeliruan pemilihan pasien.', 'rendah', NULL, 'batal',
   DATE_SUB(NOW(), INTERVAL 5 DAY)),

  -- Antrean aktif hari ini:
  -- 1. Datang paling awal (09:00 / -30 menit) -> rendah
  (4, 2, 'Kuku kelinci sudah terlalu panjang, pemilik minta dirapikan dan cek kebersihan telinga.',
   'Kelinci datang untuk pemotongan kuku dan pemeriksaan rutin kebersihan telinga.', 'rendah', 'rendah', 'menunggu',
   DATE_SUB(NOW(), INTERVAL 30 MINUTE)),
  -- 2. Datang kedua (-20 menit) -> sedang (harus tetap DI BAWAH rendah yang datang lebih awal)
  (1, 2, 'Dok, si Mochi dari kemarin lemes, tadi pagi muntah sekali setelah makan ikan tetangga.',
   'Kucing tampak lemas sejak kemarin dan sempat muntah satu kali pagi ini setelah memakan ikan.', 'sedang', 'sedang', 'menunggu',
   DATE_SUB(NOW(), INTERVAL 20 MINUTE)),
  -- 3. Datang paling akhir (-10 menit) -> darurat (harus NAIK PALING ATAS)
  (5, 2, 'Anjing tiba-tiba kejang selama hampir dua menit di rumah, napas cepat dan sulit berdiri.',
   'Anjing mengalami kejang mendadak sekitar dua menit disertai napas cepat dan kesulitan berdiri.', 'darurat', 'darurat', 'menunggu',
   DATE_SUB(NOW(), INTERVAL 10 MINUTE));
