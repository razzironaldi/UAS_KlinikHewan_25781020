<?php
declare(strict_types=1);

require_once __DIR__ . '/../http.php';
require_once __DIR__ . '/../auth.php';
require_once __DIR__ . '/../services/omniroute.php';

function handle_ai_ringkas(): never
{
    require_petugas();
    $body = read_json_body();

    $keluhan = clean_str($body['keluhan'] ?? '');
    $jenis   = clean_str($body['jenis'] ?? '');
    $umur    = clean_str($body['umur'] ?? '');

    if ($keluhan === '' || mb_strlen($keluhan) < 5) {
        json_response(400, [
            'status' => 'error',
            'error'  => 'Keluhan minimal 5 karakter sebelum diringkas oleh AI.',
            'fields' => ['keluhan' => 'Isi keluhan pemilik hewan minimal 5 karakter.'],
        ]);
    }
    if (mb_strlen($keluhan) > 2000) {
        json_response(400, [
            'status' => 'error',
            'error'  => 'Keluhan terlalu panjang (maksimal 2000 karakter).',
            'fields' => ['keluhan' => 'Maksimal 2000 karakter.'],
        ]);
    }

    $result = omniroute_summarize_complaint($keluhan, $jenis, $umur);

    if (empty($result['ok'])) {
        json_response((int) ($result['http_status'] ?? 503), [
            'status'          => 'error',
            'fallback_manual' => true,
            'error'           => (string) ($result['error'] ?? 'Layanan AI gagal. Lanjutkan pengisian secara manual.'),
        ]);
    }

    json_response(200, [
        'status' => 'ok',
        'data'   => $result['data'],
    ]);
}
