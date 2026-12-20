<?php
declare(strict_types=1);

require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../http.php';
require_once __DIR__ . '/../auth.php';

function handle_auth_login(): never
{
    $body     = read_json_body();
    $username = clean_str($body['username'] ?? '');
    $password = is_string($body['password'] ?? null) ? $body['password'] : '';

    $errors = [];
    if ($username === '') {
        $errors['username'] = 'Nama pengguna wajib diisi.';
    }
    if ($password === '') {
        $errors['password'] = 'Kata sandi wajib diisi.';
    }
    if (!empty($errors)) {
        json_response(400, [
            'status' => 'error',
            'error'  => 'Lengkapi nama pengguna dan kata sandi.',
            'fields' => $errors,
        ]);
    }

    $pdo  = get_pdo();
    $stmt = $pdo->prepare('SELECT id, username, password_hash, nama_lengkap, peran FROM petugas WHERE username = :username LIMIT 1');
    $stmt->execute(['username' => $username]);
    $row = $stmt->fetch();

    if (!$row || !password_verify($password, (string) $row['password_hash'])) {
        json_response(401, [
            'status' => 'error',
            'error'  => 'Nama pengguna atau kata sandi salah.',
        ]);
    }

    $petugas = set_petugas_session($row);
    json_response(200, [
        'status'  => 'ok',
        'message' => 'Login berhasil.',
        'data'    => ['petugas' => $petugas],
    ]);
}

function handle_auth_logout(): never
{
    clear_petugas_session();
    json_response(200, [
        'status'  => 'ok',
        'message' => 'Logout berhasil.',
    ]);
}

function handle_auth_me(): never
{
    $petugas = require_petugas();
    json_response(200, [
        'status' => 'ok',
        'data'   => ['petugas' => $petugas],
    ]);
}
