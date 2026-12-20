<?php
declare(strict_types=1);

require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../http.php';
require_once __DIR__ . '/../auth.php';

const ALLOWED_URGENSI = ['rendah', 'sedang', 'darurat'];
const ALLOWED_STATUS  = ['menunggu', 'diperiksa', 'selesai', 'batal'];

function handle_antrean_list(): never
{
    require_petugas();
    $pdo = get_pdo();

    // ATURAN KEPUTUSAN AKHIR:
    // 1. Hanya status aktif ('menunggu', 'diperiksa') yang tampil di antrean.
    //    Status 'selesai' dan 'batal' hilang dari antrean, tetap di riwayat pasien.
    // 2. 'darurat' naik paling atas (urut datang antar-darurat).
    // 3. Selain 'darurat' ('sedang' dan 'rendah') murni urutan datang (FIFO) - TIDAK saling menyalip.
    $sql = <<<'SQL'
        SELECT
            k.id,
            k.hewan_id,
            k.keluhan_asli,
            k.ringkasan_keluhan,
            k.urgensi,
            k.urgensi_ai,
            k.status,
            k.waktu_daftar,
            k.updated_at,
            h.nama_hewan,
            h.jenis,
            h.umur,
            h.nama_pemilik,
            h.no_hp,
            p.nama_lengkap AS petugas_nama
        FROM kunjungan k
        INNER JOIN hewan h ON h.id = k.hewan_id
        INNER JOIN petugas p ON p.id = k.petugas_id
        WHERE k.status IN ('menunggu', 'diperiksa')
        ORDER BY
            (k.urgensi = 'darurat') DESC,
            k.waktu_daftar ASC,
            k.id ASC
    SQL;

    $rows = $pdo->query($sql)->fetchAll();

    $ringkasan = [
        'total_aktif' => count($rows),
        'darurat'     => 0,
        'menunggu'    => 0,
        'diperiksa'   => 0,
    ];

    foreach ($rows as $idx => &$row) {
        $row['id']            = (int) $row['id'];
        $row['hewan_id']      = (int) $row['hewan_id'];
        $row['nomor_antrean'] = $idx + 1;
        if ($row['urgensi'] === 'darurat') {
            $ringkasan['darurat']++;
        }
        if ($row['status'] === 'menunggu') {
            $ringkasan['menunggu']++;
        } elseif ($row['status'] === 'diperiksa') {
            $ringkasan['diperiksa']++;
        }
    }
    unset($row);

    json_response(200, [
        'status'    => 'ok',
        'ringkasan' => $ringkasan,
        'data'      => $rows,
    ]);
}

function handle_kunjungan_create(): never
{
    $petugas = require_petugas();
    $body    = read_json_body();

    $hewanId          = isset($body['hewan_id']) ? (int) $body['hewan_id'] : 0;
    $keluhanAsli      = clean_str($body['keluhan_asli'] ?? '');
    $ringkasanKeluhan = clean_str($body['ringkasan_keluhan'] ?? '');
    $urgensi          = strtolower(clean_str($body['urgensi'] ?? ''));
    $urgensiAiRaw     = $body['urgensi_ai'] ?? null;
    $urgensiAi        = is_string($urgensiAiRaw) && trim($urgensiAiRaw) !== '' ? strtolower(trim($urgensiAiRaw)) : null;

    if ($urgensi === 'ringan') {
        $urgensi = 'rendah';
    }
    if ($urgensiAi === 'ringan') {
        $urgensiAi = 'rendah';
    }

    $errors = [];
    if ($hewanId <= 0) {
        $errors['hewan_id'] = 'Pasien hewan wajib dipilih.';
    }
    if ($keluhanAsli === '' || mb_strlen($keluhanAsli) < 3) {
        $errors['keluhan_asli'] = 'Keluhan pemilik wajib diisi (minimal 3 karakter).';
    } elseif (mb_strlen($keluhanAsli) > 2000) {
        $errors['keluhan_asli'] = 'Keluhan maksimal 2000 karakter.';
    }
    if (!in_array($urgensi, ALLOWED_URGENSI, true)) {
        $errors['urgensi'] = 'Tingkat urgensi harus dipilih: rendah, sedang, atau darurat.';
    }
    if ($urgensiAi !== null && !in_array($urgensiAi, ALLOWED_URGENSI, true)) {
        $errors['urgensi_ai'] = 'Nilai urgensi_ai tidak valid.';
    }

    // Jika mode manual dan ringkasan tidak diisi terpisah, gunakan ringkasan dari keluhan asli
    if ($ringkasanKeluhan === '' && $keluhanAsli !== '') {
        $ringkasanKeluhan = mb_strlen($keluhanAsli) > 300
            ? mb_substr($keluhanAsli, 0, 297) . '...'
            : $keluhanAsli;
    } elseif (mb_strlen($ringkasanKeluhan) > 500) {
        $errors['ringkasan_keluhan'] = 'Ringkasan keluhan maksimal 500 karakter.';
    }

    if (!empty($errors)) {
        json_response(400, [
            'status' => 'error',
            'error'  => 'Data kunjungan belum valid. Periksa kolom yang ditandai.',
            'fields' => $errors,
        ]);
    }

    $pdo = get_pdo();
    $cek = $pdo->prepare('SELECT id FROM hewan WHERE id = :id LIMIT 1');
    $cek->execute(['id' => $hewanId]);
    if (!$cek->fetch()) {
        json_response(404, [
            'status' => 'error',
            'error'  => 'Pasien hewan tidak ditemukan.',
        ]);
    }

    $stmt = $pdo->prepare(
        <<<'SQL'
        INSERT INTO kunjungan (hewan_id, petugas_id, keluhan_asli, ringkasan_keluhan, urgensi, urgensi_ai, status)
        VALUES (:hewan_id, :petugas_id, :keluhan_asli, :ringkasan_keluhan, :urgensi, :urgensi_ai, 'menunggu')
        SQL
    );
    $stmt->execute([
        'hewan_id'          => $hewanId,
        'petugas_id'        => $petugas['id'],
        'keluhan_asli'      => $keluhanAsli,
        'ringkasan_keluhan' => $ringkasanKeluhan,
        'urgensi'           => $urgensi,
        'urgensi_ai'        => $urgensiAi,
    ]);

    $id = (int) $pdo->lastInsertId();
    $fetch = $pdo->prepare(
        <<<'SQL'
        SELECT
            k.id, k.hewan_id, k.keluhan_asli, k.ringkasan_keluhan, k.urgensi, k.urgensi_ai,
            k.status, k.waktu_daftar, k.updated_at,
            h.nama_hewan, h.jenis, h.umur, h.nama_pemilik, h.no_hp,
            p.nama_lengkap AS petugas_nama
        FROM kunjungan k
        INNER JOIN hewan h ON h.id = k.hewan_id
        INNER JOIN petugas p ON p.id = k.petugas_id
        WHERE k.id = :id
        SQL
    );
    $fetch->execute(['id' => $id]);
    $row = $fetch->fetch();
    $row['id']       = (int) $row['id'];
    $row['hewan_id'] = (int) $row['hewan_id'];

    json_response(201, [
        'status'  => 'ok',
        'message' => 'Kunjungan berhasil didaftarkan ke antrean.',
        'data'    => $row,
    ]);
}

function handle_kunjungan_update_status(int $id): never
{
    require_petugas();
    $body   = read_json_body();
    $status = strtolower(clean_str($body['status'] ?? ''));

    if (!in_array($status, ALLOWED_STATUS, true)) {
        json_response(400, [
            'status' => 'error',
            'error'  => 'Status kunjungan tidak valid. Gunakan: menunggu, diperiksa, selesai, atau batal.',
            'fields' => ['status' => 'Pilih salah satu: menunggu, diperiksa, selesai, batal.'],
        ]);
    }

    $pdo = get_pdo();
    $cek = $pdo->prepare('SELECT id, status FROM kunjungan WHERE id = :id LIMIT 1');
    $cek->execute(['id' => $id]);
    $existing = $cek->fetch();

    if (!$existing) {
        json_response(404, [
            'status' => 'error',
            'error'  => 'Data kunjungan tidak ditemukan.',
        ]);
    }

    $upd = $pdo->prepare('UPDATE kunjungan SET status = :status WHERE id = :id');
    $upd->execute(['status' => $status, 'id' => $id]);

    $fetch = $pdo->prepare(
        <<<'SQL'
        SELECT
            k.id, k.hewan_id, k.keluhan_asli, k.ringkasan_keluhan, k.urgensi, k.urgensi_ai,
            k.status, k.waktu_daftar, k.updated_at,
            h.nama_hewan, h.jenis, h.nama_pemilik, h.no_hp
        FROM kunjungan k
        INNER JOIN hewan h ON h.id = k.hewan_id
        WHERE k.id = :id
        SQL
    );
    $fetch->execute(['id' => $id]);
    $row = $fetch->fetch();
    $row['id']       = (int) $row['id'];
    $row['hewan_id'] = (int) $row['hewan_id'];

    json_response(200, [
        'status'  => 'ok',
        'message' => "Status kunjungan diperbarui menjadi {$status}.",
        'data'    => $row,
    ]);
}

function handle_kunjungan_delete_forbidden(): never
{
    require_petugas();
    json_response(405, [
        'status' => 'error',
        'error'  => 'Data kunjungan tidak dapat dihapus demi menjaga riwayat klinik. Tandai kunjungan sebagai batal melalui PATCH /api/kunjungan/{id}/status.',
    ]);
}
