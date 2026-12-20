<?php
declare(strict_types=1);

require_once __DIR__ . '/env.php';
require_once __DIR__ . '/http.php';

function start_app_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    load_env(dirname(__DIR__) . '/.env');
    $sessionName = env_get('SESSION_NAME', 'KLINIK_HEWAN_SESS') ?: 'KLINIK_HEWAN_SESS';

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');

    session_name($sessionName);
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'secure'   => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off'),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function current_petugas(): ?array
{
    start_app_session();
    if (empty($_SESSION['petugas']) || !is_array($_SESSION['petugas'])) {
        return null;
    }
    return $_SESSION['petugas'];
}

function require_petugas(): array
{
    $petugas = current_petugas();
    if ($petugas === null) {
        json_response(401, [
            'status' => 'error',
            'error'  => 'Autentikasi petugas diperlukan. Silakan login terlebih dahulu.',
        ]);
    }
    return $petugas;
}

function set_petugas_session(array $petugasRow): array
{
    start_app_session();
    session_regenerate_id(true);
    $payload = [
        'id'           => (int) $petugasRow['id'],
        'username'     => (string) $petugasRow['username'],
        'nama_lengkap' => (string) $petugasRow['nama_lengkap'],
        'peran'        => (string) $petugasRow['peran'],
    ];
    $_SESSION['petugas'] = $payload;
    return $payload;
}

function clear_petugas_session(): void
{
    start_app_session();
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            '',
            time() - 42000,
            $params['path'],
            $params['domain'],
            (bool) $params['secure'],
            (bool) $params['httponly']
        );
    }
    session_destroy();
}
