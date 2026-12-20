<?php
declare(strict_types=1);

require_once __DIR__ . '/http.php';
require_once __DIR__ . '/controllers/auth_controller.php';
require_once __DIR__ . '/controllers/hewan_controller.php';
require_once __DIR__ . '/controllers/ai_controller.php';
require_once __DIR__ . '/controllers/kunjungan_controller.php';

function dispatch_api(): never
{
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    $uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

    // Mendukung pemasangan di root (/api/...) maupun subdirektori (.../api/...)
    $apiPos = strpos($uriPath, '/api');
    $path   = $apiPos !== false ? substr($uriPath, $apiPos) : $uriPath;
    $path   = rtrim($path, '/') ?: '/';

    try {
        // 1. Autentikasi petugas
        if ($path === '/api/auth/login' && $method === 'POST') {
            handle_auth_login();
        }
        if ($path === '/api/auth/logout' && $method === 'POST') {
            handle_auth_logout();
        }
        if ($path === '/api/auth/me' && $method === 'GET') {
            handle_auth_me();
        }

        // 2. Pasien hewan & riwayat kunjungan
        if ($path === '/api/hewan' && $method === 'GET') {
            handle_hewan_list();
        }
        if ($path === '/api/hewan' && $method === 'POST') {
            handle_hewan_create();
        }
        if (preg_match('#^/api/hewan/(\d+)$#', $path, $m) && $method === 'GET') {
            handle_hewan_detail((int) $m[1]);
        }

        // 3. Asisten AI OmniRoute (ringkas keluhan & usul urgensi)
        if ($path === '/api/ai/ringkas' && $method === 'POST') {
            handle_ai_ringkas();
        }

        // 4. Antrean & kunjungan
        if ($path === '/api/antrean' && $method === 'GET') {
            handle_antrean_list();
        }
        if ($path === '/api/kunjungan' && $method === 'POST') {
            handle_kunjungan_create();
        }
        if (preg_match('#^/api/kunjungan/(\d+)/status$#', $path, $m) && $method === 'PATCH') {
            handle_kunjungan_update_status((int) $m[1]);
        }
        if (preg_match('#^/api/kunjungan/(\d+)$#', $path) && $method === 'DELETE') {
            handle_kunjungan_delete_forbidden();
        }

        json_response(404, [
            'status' => 'error',
            'error'  => "Endpoint {$method} {$path} tidak ditemukan.",
        ]);
    } catch (PDOException $e) {
        json_response(500, [
            'status' => 'error',
            'error'  => 'Terjadi kesalahan pada basis data. Pastikan MySQL berjalan dan skema sudah diimpor.',
        ]);
    } catch (Throwable $e) {
        json_response(500, [
            'status' => 'error',
            'error'  => 'Terjadi kesalahan internal server.',
        ]);
    }
}
