<?php
declare(strict_types=1);

/**
 * Router untuk PHP built-in server:
 *   php -S 127.0.0.1:8000 router.php
 */
$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

if ($uriPath === '/api' || str_starts_with($uriPath, '/api/')) {
    require_once __DIR__ . '/api/router.php';
    dispatch_api();
}

$publicDir  = __DIR__ . DIRECTORY_SEPARATOR . 'public';
$targetPath = realpath($publicDir . $uriPath);

if ($targetPath !== false && str_starts_with($targetPath, realpath($publicDir)) && is_file($targetPath)) {
    $ext = strtolower(pathinfo($targetPath, PATHINFO_EXTENSION));
    $mimeMap = [
        'html' => 'text/html; charset=utf-8',
        'css'  => 'text/css; charset=utf-8',
        'js'   => 'application/javascript; charset=utf-8',
        'json' => 'application/json; charset=utf-8',
        'svg'  => 'image/svg+xml',
        'png'  => 'image/png',
        'jpg'  => 'image/jpeg',
        'ico'  => 'image/x-icon',
        'woff2'=> 'font/woff2',
    ];
    header('Content-Type: ' . ($mimeMap[$ext] ?? 'application/octet-stream'));
    header('X-Content-Type-Options: nosniff');
    readfile($targetPath);
    exit;
}

$indexFile = $publicDir . DIRECTORY_SEPARATOR . 'index.html';
if (is_file($indexFile)) {
    header('Content-Type: text/html; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    readfile($indexFile);
    exit;
}

http_response_code(503);
header('Content-Type: text/plain; charset=utf-8');
echo "Frontend belum dibuild. Jalankan 'npm run build' di folder frontend/.";
