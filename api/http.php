<?php
declare(strict_types=1);

function send_security_headers(): void
{
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: no-referrer');
    header('Cache-Control: no-store, no-cache, must-revalidate');
}

function json_response(int $status, array $payload): never
{
    http_response_code($status);
    send_security_headers();
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function read_json_body(int $maxBytes = 32768): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    if (strlen($raw) > $maxBytes) {
        json_response(413, [
            'status' => 'error',
            'error'  => 'Ukuran payload terlalu besar.',
        ]);
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        json_response(400, [
            'status' => 'error',
            'error'  => 'Format body JSON tidak valid.',
        ]);
    }
    return $decoded;
}

function clean_str(mixed $value): string
{
    if (!is_string($value)) {
        return '';
    }
    return trim($value);
}

function normalize_phone(string $phone): string
{
    return preg_replace('/[^0-9+]/', '', trim($phone)) ?? '';
}
