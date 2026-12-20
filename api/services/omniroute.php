<?php
declare(strict_types=1);

require_once __DIR__ . '/../env.php';

const OMNIROUTE_SYSTEM_PROMPT = <<<'PROMPT'
Anda adalah asisten triase administrasi untuk petugas klinik hewan.
Tugas Anda HANYA dua hal:
1. Meringkas keluhan pemilik hewan menjadi 1 sampai 2 kalimat yang ringkas, jelas, dan objektif dalam Bahasa Indonesia.
2. Mengusulkan tingkat urgensi dengan tepat satu nilai: "rendah", "sedang", atau "darurat".

Panduan tingkat urgensi:
- "darurat": kondisi akut/mengancam nyawa (misalnya kejang, sesak napas berat, perdarahan aktif, tidak sadar, tertabrak/trauma berat, dugaan keracunan akut, muntah/diare berdarah hebat).
- "sedang": keluhan sakit yang perlu pemeriksaan dokter hari ini tetapi stabil (misalnya lemas, muntah/diare ringan-sedang, tidak nafsu makan, luka ringan, demam, gatal berat, pincang ringan).
- "rendah": layanan rutin atau keluhan sangat ringan (misalnya potong kuku, vaksinasi, pemeriksaan rutin, perawatan telinga ringan, kontrol biasa).

ATURAN KERAS:
- DILARANG memberikan diagnosis penyakit apa pun.
- DILARANG menyebut, menyarankan, atau meresepkan nama obat, vitamin, dosis, atau tindakan medis.
- Balas HANYA dengan objek JSON valid tanpa teks pengantar dan tanpa markdown, persis format:
{"ringkasan":"...","urgensi":"rendah|sedang|darurat"}
PROMPT;

function parse_omniroute_ai_json(string $rawContent): ?array
{
    $cleaned = trim($rawContent);
    if ($cleaned === '') {
        return null;
    }

    // Hilangkan pembungkus ```json ... ``` jika model menambahkannya
    if (preg_match('/```(?:json)?\s*(\{.*?\})\s*```/is', $cleaned, $m)) {
        $cleaned = $m[1];
    } elseif (!str_starts_with($cleaned, '{')) {
        $start = strpos($cleaned, '{');
        $end   = strrpos($cleaned, '}');
        if ($start !== false && $end !== false && $end > $start) {
            $cleaned = substr($cleaned, $start, $end - $start + 1);
        }
    }

    $decoded = json_decode($cleaned, true);
    if (!is_array($decoded)) {
        return null;
    }

    $ringkasan = isset($decoded['ringkasan']) && is_string($decoded['ringkasan'])
        ? trim(preg_replace('/\s+/', ' ', $decoded['ringkasan']) ?? '')
        : '';

    $urgensiRaw = isset($decoded['urgensi']) && is_string($decoded['urgensi'])
        ? strtolower(trim($decoded['urgensi']))
        : '';

    if ($urgensiRaw === 'ringan') {
        $urgensiRaw = 'rendah';
    }

    $allowedUrgensi = ['rendah', 'sedang', 'darurat'];
    if ($ringkasan === '' || !in_array($urgensiRaw, $allowedUrgensi, true)) {
        return null;
    }

    if (mb_strlen($ringkasan) > 480) {
        $ringkasan = mb_substr($ringkasan, 0, 477) . '...';
    }

    return [
        'ringkasan' => $ringkasan,
        'urgensi'   => $urgensiRaw,
    ];
}

function resolve_ca_bundle_path(): ?string
{
    $candidates = [
        env_get('OMNIROUTE_CA_BUNDLE', '') ?: '',
        (string) ini_get('curl.cainfo'),
        (string) ini_get('openssl.cafile'),
        'C:/laragon/etc/ssl/cacert.pem',
        'C:/xampp/apache/bin/curl-ca-bundle.crt',
        'C:/php/extras/ssl/cacert.pem',
    ];
    foreach ($candidates as $path) {
        $trimmed = trim($path);
        if ($trimmed !== '' && is_file($trimmed) && is_readable($trimmed)) {
            return $trimmed;
        }
    }
    return null;
}

function default_omniroute_http_post(string $url, string $apiKey, array $payload, int $timeout): array
{
    if (!function_exists('curl_init')) {
        return [
            'ok'          => false,
            'http_code'   => 0,
            'body'        => '',
            'curl_errno'  => -1,
            'curl_error'  => 'Ekstensi PHP cURL tidak aktif.',
        ];
    }

    $ch = curl_init($url);
    $jsonPayload = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

    $opts = [
        CURLOPT_POST           => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => min(12, $timeout),
        CURLOPT_TIMEOUT        => $timeout,
        CURLOPT_HTTPHEADER     => [
            'Authorization: Bearer ' . $apiKey,
            'Content-Type: application/json',
            'Accept: application/json',
        ],
        CURLOPT_POSTFIELDS     => $jsonPayload,
    ];

    $caPath = resolve_ca_bundle_path();
    if ($caPath !== null) {
        $opts[CURLOPT_CAINFO] = $caPath;
    } elseif (defined('CURLSSLOPT_NATIVE_CA')) {
        $opts[CURLOPT_SSL_OPTIONS] = CURLSSLOPT_NATIVE_CA;
    }

    curl_setopt_array($ch, $opts);

    $body      = curl_exec($ch);
    $curlErrno = curl_errno($ch);
    $curlError = curl_error($ch);
    $httpCode  = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    return [
        'ok'         => ($curlErrno === 0 && $body !== false),
        'http_code'  => $httpCode,
        'body'       => is_string($body) ? $body : '',
        'curl_errno' => $curlErrno,
        'curl_error' => $curlError,
    ];
}

/**
 * Memanggil OmniRoute untuk meringkas keluhan (1-2 kalimat) dan mengusulkan urgensi.
 * Parameter $httpClient dapat di-inject saat unit testing agar tidak menghabiskan kuota.
 */
function omniroute_summarize_complaint(
    string $keluhan,
    string $jenis = '',
    string $umur = '',
    ?callable $httpClient = null
): array {
    load_env(dirname(__DIR__, 2) . '/.env');

    $url     = env_get('OMNIROUTE_URL', 'https://omni.ib-center.com/v1/chat/completions') ?: 'https://omni.ib-center.com/v1/chat/completions';
    $model   = env_get('OMNIROUTE_MODEL', 'bansos.v1.prodi.mi') ?: 'bansos.v1.prodi.mi';
    $apiKey  = trim((string) env_get('OMNIROUTE_API_KEY', ''));
    $timeout = max(5, min(45, (int) (env_get('OMNIROUTE_TIMEOUT', '30') ?: 30)));

    if ($apiKey === '' || $apiKey === 'ISI_API_KEY_OMNIROUTE_DI_SINI') {
        return [
            'ok'          => false,
            'http_status' => 503,
            'error'       => 'Layanan AI belum dikonfigurasi di server. Silakan isi ringkasan dan pilih urgensi secara manual.',
        ];
    }

    $contextLines = [];
    if ($jenis !== '') {
        $contextLines[] = 'Jenis hewan: ' . $jenis;
    }
    if ($umur !== '') {
        $contextLines[] = 'Umur hewan: ' . $umur;
    }
    $contextLines[] = 'Keluhan pemilik: ' . $keluhan;

    $payload = [
        'model'       => $model,
        'messages'    => [
            ['role' => 'system', 'content' => OMNIROUTE_SYSTEM_PROMPT],
            ['role' => 'user', 'content' => implode("\n", $contextLines)],
        ],
        'temperature' => 0.2,
        'max_tokens'  => 800,
        'stream'      => false,
    ];

    $client = $httpClient ?? 'default_omniroute_http_post';
    $res    = $client($url, $apiKey, $payload, $timeout);

    if (empty($res['ok'])) {
        $isTimeout = ((int) ($res['curl_errno'] ?? 0) === 28);
        return [
            'ok'          => false,
            'http_status' => $isTimeout ? 504 : 503,
            'error'       => $isTimeout
                ? 'Layanan AI terlalu lambat merespons (timeout). Silakan isi ringkasan dan pilih urgensi secara manual.'
                : 'Layanan AI tidak dapat dihubungi saat ini. Silakan isi ringkasan dan pilih urgensi secara manual.',
        ];
    }

    $httpCode = (int) ($res['http_code'] ?? 0);
    if ($httpCode === 429) {
        return [
            'ok'          => false,
            'http_status' => 503,
            'error'       => 'Kuota permintaan AI sedang penuh (HTTP 429). Silakan lanjutkan pengisian secara manual.',
        ];
    }
    if ($httpCode < 200 || $httpCode >= 300) {
        return [
            'ok'          => false,
            'http_status' => 502,
            'error'       => "Layanan AI mengembalikan gangguan (HTTP {$httpCode}). Silakan lanjutkan pengisian secara manual.",
        ];
    }

    $data = json_decode((string) ($res['body'] ?? ''), true);
    $content = $data['choices'][0]['message']['content'] ?? null;
    if (!is_string($content)) {
        return [
            'ok'          => false,
            'http_status' => 502,
            'error'       => 'Format respons AI tidak dapat dibaca. Silakan isi ringkasan dan pilih urgensi secara manual.',
        ];
    }

    $parsed = parse_omniroute_ai_json($content);
    if ($parsed === null) {
        return [
            'ok'          => false,
            'http_status' => 502,
            'error'       => 'Keluaran AI tidak sesuai format yang diharapkan. Silakan isi ringkasan dan pilih urgensi secara manual.',
        ];
    }

    return [
        'ok'          => true,
        'http_status' => 200,
        'data'        => [
            'ringkasan' => $parsed['ringkasan'],
            'urgensi'   => $parsed['urgensi'],
            'model'     => (string) ($data['model'] ?? $model),
            'catatan'   => 'Hasil ini hanya usulan AI (tanpa diagnosis maupun obat). Periksa dan ubah bila perlu sebelum disimpan.',
        ],
    ];
}
