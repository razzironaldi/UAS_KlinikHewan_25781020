<?php
declare(strict_types=1);

require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../http.php';
require_once __DIR__ . '/../auth.php';

function handle_hewan_list(): never
{
    require_petugas();
    $q = clean_str($_GET['q'] ?? '');
    $pdo = get_pdo();

    $sql = <<<'SQL'
        SELECT
            h.id,
            h.nama_hewan,
            h.jenis,
            h.umur,
            h.nama_pemilik,
            h.no_hp,
            h.created_at,
            COUNT(k.id) AS total_kunjungan,
            MAX(k.waktu_daftar) AS kunjungan_terakhir
        FROM hewan h
        LEFT JOIN kunjungan k ON k.hewan_id = h.id
    SQL;

    $params = [];
    if ($q !== '') {
        $qDigits = preg_replace('/[^0-9]/', '', $q) ?? '';
        $conditions = [
            'h.nama_hewan LIKE :q_nama',
            'h.no_hp LIKE :q_hp',
            'h.nama_pemilik LIKE :q_pemilik',
        ];
        $params['q_nama']    = '%' . $q . '%';
        $params['q_hp']      = '%' . $q . '%';
        $params['q_pemilik'] = '%' . $q . '%';

        if ($qDigits !== '' && $qDigits !== $q) {
            $conditions[]       = "REPLACE(REPLACE(h.no_hp, '-', ''), ' ', '') LIKE :q_digits";
            $params['q_digits'] = '%' . $qDigits . '%';
        }
        $sql .= ' WHERE (' . implode(' OR ', $conditions) . ')';
    }

    $sql .= ' GROUP BY h.id ORDER BY h.nama_hewan ASC, h.id DESC LIMIT 100';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();

    foreach ($rows as &$row) {
        $row['id']              = (int) $row['id'];
        $row['total_kunjungan'] = (int) $row['total_kunjungan'];
    }
    unset($row);

    json_response(200, [
        'status' => 'ok',
        'query'  => $q,
        'total'  => count($rows),
        'data'   => $rows,
    ]);
}

function handle_hewan_create(): never
{
    require_petugas();
    $body = read_json_body();

    $namaHewan   = clean_str($body['nama_hewan'] ?? '');
    $jenis       = clean_str($body['jenis'] ?? '');
    $umur        = clean_str($body['umur'] ?? '');
    $namaPemilik = clean_str($body['nama_pemilik'] ?? '');
    $noHpRaw     = clean_str($body['no_hp'] ?? '');
    $noHp        = normalize_phone($noHpRaw);

    $errors = [];
    if ($namaHewan === '' || mb_strlen($namaHewan) > 100) {
        $errors['nama_hewan'] = 'Nama hewan wajib diisi (maksimal 100 karakter).';
    }
    if ($jenis === '' || mb_strlen($jenis) > 60) {
        $errors['jenis'] = 'Jenis hewan wajib diisi (contoh: Kucing, Anjing, Kelinci).';
    }
    if ($umur === '' || mb_strlen($umur) > 50) {
        $errors['umur'] = 'Umur hewan wajib diisi (contoh: 2 tahun atau 6 bulan).';
    }
    if ($namaPemilik === '' || mb_strlen($namaPemilik) > 100) {
        $errors['nama_pemilik'] = 'Nama pemilik wajib diisi (maksimal 100 karakter).';
    }
    $digitCount = strlen(preg_replace('/[^0-9]/', '', $noHp) ?? '');
    if ($noHp === '' || $digitCount < 8 || $digitCount > 16) {
        $errors['no_hp'] = 'Nomor HP pemilik wajib diisi (8–16 digit angka).';
    }

    if (!empty($errors)) {
        json_response(400, [
            'status' => 'error',
            'error'  => 'Data hewan belum valid. Periksa kolom yang ditandai.',
            'fields' => $errors,
        ]);
    }

    $pdo  = get_pdo();
    $stmt = $pdo->prepare(
        'INSERT INTO hewan (nama_hewan, jenis, umur, nama_pemilik, no_hp) VALUES (:nama_hewan, :jenis, :umur, :nama_pemilik, :no_hp)'
    );
    $stmt->execute([
        'nama_hewan'   => $namaHewan,
        'jenis'        => $jenis,
        'umur'         => $umur,
        'nama_pemilik' => $namaPemilik,
        'no_hp'        => $noHp,
    ]);

    $id = (int) $pdo->lastInsertId();
    $fetch = $pdo->prepare('SELECT id, nama_hewan, jenis, umur, nama_pemilik, no_hp, created_at FROM hewan WHERE id = :id');
    $fetch->execute(['id' => $id]);
    $hewan = $fetch->fetch();
    $hewan['id'] = (int) $hewan['id'];

    json_response(201, [
        'status'  => 'ok',
        'message' => 'Data hewan berhasil disimpan.',
        'data'    => $hewan,
    ]);
}

function handle_hewan_detail(int $id): never
{
    require_petugas();
    $pdo = get_pdo();

    $stmt = $pdo->prepare('SELECT id, nama_hewan, jenis, umur, nama_pemilik, no_hp, created_at FROM hewan WHERE id = :id LIMIT 1');
    $stmt->execute(['id' => $id]);
    $hewan = $stmt->fetch();

    if (!$hewan) {
        json_response(404, [
            'status' => 'error',
            'error'  => 'Data hewan tidak ditemukan.',
        ]);
    }
    $hewan['id'] = (int) $hewan['id'];

    // Seluruh riwayat kunjungan tampil termasuk status 'selesai' dan 'batal'
    $histStmt = $pdo->prepare(
        <<<'SQL'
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
            p.nama_lengkap AS petugas_nama
        FROM kunjungan k
        INNER JOIN petugas p ON p.id = k.petugas_id
        WHERE k.hewan_id = :hewan_id
        ORDER BY k.waktu_daftar DESC, k.id DESC
        SQL
    );
    $histStmt->execute(['hewan_id' => $id]);
    $riwayat = $histStmt->fetchAll();

    foreach ($riwayat as &$item) {
        $item['id']       = (int) $item['id'];
        $item['hewan_id'] = (int) $item['hewan_id'];
    }
    unset($item);

    json_response(200, [
        'status' => 'ok',
        'data'   => [
            'hewan'             => $hewan,
            'riwayat_kunjungan' => $riwayat,
        ],
    ]);
}
