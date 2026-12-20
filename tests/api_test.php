<?php
declare(strict_types=1);

/**
 * Pengujian otomatis:
 * 1. Unit test OmniRoute parser & fallback error/timeout (tanpa memakan kuota kelas)
 * 2. Integration test seluruh endpoint HTTP + MySQL terhadap PHP server lokal
 *
 * Cara jalankan: php tests/api_test.php [baseUrl]
 */

require_once dirname(__DIR__) . '/api/services/omniroute.php';
require_once dirname(__DIR__) . '/api/db.php';

$passed = 0;
$failed = 0;

function assert_true(bool $cond, string $label): void
{
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "[PASS] {$label}\n";
    } else {
        $failed++;
        echo "[FAIL] {$label}\n";
    }
}

function http_req(string $method, string $url, ?array $json = null, string $cookieFile = ''): array
{
    $ch = curl_init($url);
    $headers = ['Accept: application/json'];
    $opts = [
        CURLOPT_CUSTOMREQUEST  => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 15,
    ];
    if ($json !== null) {
        $headers[] = 'Content-Type: application/json';
        $opts[CURLOPT_POSTFIELDS] = json_encode($json, JSON_UNESCAPED_UNICODE);
    }
    if ($cookieFile !== '') {
        $opts[CURLOPT_COOKIEJAR]  = $cookieFile;
        $opts[CURLOPT_COOKIEFILE] = $cookieFile;
    }
    $opts[CURLOPT_HTTPHEADER] = $headers;
    curl_setopt_array($ch, $opts);
    $raw  = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err  = curl_error($ch);
    curl_close($ch);

    return [
        'code' => $code,
        'raw'  => is_string($raw) ? $raw : '',
        'json' => is_string($raw) ? json_decode($raw, true) : null,
        'err'  => $err,
    ];
}

echo "=== 1. Unit Test OmniRoute Parser & Fallback ===\n";

$parsed1 = parse_omniroute_ai_json("```json\n{\"ringkasan\":\"Kucing lemas sejak kemarin dan muntah satu kali.\",\"urgensi\":\"sedang\"}\n```");
assert_true($parsed1 !== null && $parsed1['urgensi'] === 'sedang', 'Parser membersihkan markdown fence JSON');

$parsed2 = parse_omniroute_ai_json('{"ringkasan":"Potong kuku rutin.","urgensi":"ringan"}');
assert_true($parsed2 !== null && $parsed2['urgensi'] === 'rendah', 'Parser menormalkan "ringan" menjadi "rendah"');

$parsedBad = parse_omniroute_ai_json('{"ringkasan":"Cuma teks","urgensi":"super_darurat"}');
assert_true($parsedBad === null, 'Parser menolak urgensi di luar enum valid');

$mockTimeout = omniroute_summarize_complaint('Kucing muntah sejak pagi', 'Kucing', '1 tahun', function () {
    return ['ok' => false, 'http_code' => 0, 'body' => '', 'curl_errno' => 28, 'curl_error' => 'Timed out'];
});
assert_true($mockTimeout['ok'] === false && $mockTimeout['http_status'] === 504, 'Fallback timeout AI mengembalikan status 504 dan pesan manual');

$mock429 = omniroute_summarize_complaint('Anjing kejang mendadak', 'Anjing', '3 tahun', function () {
    return ['ok' => true, 'http_code' => 429, 'body' => '{"error":"rate limit"}', 'curl_errno' => 0, 'curl_error' => ''];
});
assert_true($mock429['ok'] === false && $mock429['http_status'] === 503, 'Fallback HTTP 429 AI mengembalikan status 503');

$mockOk = omniroute_summarize_complaint('Anjing kejang dua menit', 'Anjing', '3 tahun', function ($url, $apiKey, $payload) {
    // Pastikan system prompt mengandung larangan diagnosis dan obat
    $sys = $payload['messages'][0]['content'] ?? '';
    if (!str_contains($sys, 'DILARANG memberikan diagnosis') || !str_contains($sys, 'DILARANG menyebut')) {
        return ['ok' => false, 'http_code' => 500, 'body' => '', 'curl_errno' => 0, 'curl_error' => 'Prompt hilang'];
    }
    return [
        'ok' => true,
        'http_code' => 200,
        'body' => json_encode([
            'model' => 'bansos.v1.prodi.mi',
            'choices' => [[
                'message' => ['content' => '{"ringkasan":"Anjing mengalami kejang selama dua menit.","urgensi":"darurat"}'],
            ]],
        ]),
        'curl_errno' => 0,
        'curl_error' => '',
    ];
});
assert_true($mockOk['ok'] === true && $mockOk['data']['urgensi'] === 'darurat', 'Mock OmniRoute sukses & membawa guard larangan diagnosis/obat');

$baseUrl = $argv[1] ?? '';
if ($baseUrl !== '') {
    echo "\n=== 2. Integration Test HTTP API ({$baseUrl}) ===\n";
    $cookieFile = tempnam(sys_get_temp_dir(), 'kh_test_');

    // A. Proteksi akses tanpa login
    $unauthAntrean = http_req('GET', "{$baseUrl}/api/antrean");
    assert_true($unauthAntrean['code'] === 401, 'GET /api/antrean tanpa login ditolak 401');

    $unauthHewan = http_req('GET', "{$baseUrl}/api/hewan");
    assert_true($unauthHewan['code'] === 401, 'GET /api/hewan tanpa login ditolak 401');

    $unauthAi = http_req('POST', "{$baseUrl}/api/ai/ringkas", ['keluhan' => 'Kucing muntah']);
    assert_true($unauthAi['code'] === 401, 'POST /api/ai/ringkas tanpa login ditolak 401');

    // B. Login gagal (password klinik123 harus gagal) & login sukses
    $badLogin = http_req('POST', "{$baseUrl}/api/auth/login", ['username' => 'steve', 'password' => 'klinik123'], $cookieFile);
    assert_true($badLogin['code'] === 401, 'Login dengan password lemah klinik123 ditolak 401');

    $goodLogin = http_req('POST', "{$baseUrl}/api/auth/login", ['username' => 'steve', 'password' => 'VetSteve#2026'], $cookieFile);
    assert_true($goodLogin['code'] === 200 && ($goodLogin['json']['data']['petugas']['username'] ?? '') === 'steve', 'Login petugas steve berhasil (200)');

    $me = http_req('GET', "{$baseUrl}/api/auth/me", null, $cookieFile);
    assert_true($me['code'] === 200 && ($me['json']['data']['petugas']['peran'] ?? '') === 'dokter', 'GET /api/auth/me mengembalikan sesi aktif');

    // C. Pencarian hewan: nama kembar "Milo" dan pencarian lewat no_hp
    $searchMilo = http_req('GET', "{$baseUrl}/api/hewan?q=Milo", null, $cookieFile);
    assert_true($searchMilo['code'] === 200 && ($searchMilo['json']['total'] ?? 0) >= 2, 'Cari "Milo" mengembalikan >= 2 hewan berbeda');

    $searchHp = http_req('GET', "{$baseUrl}/api/hewan?q=081271001122", null, $cookieFile);
    assert_true($searchHp['code'] === 200 && ($searchHp['json']['total'] ?? 0) >= 2, 'Cari no_hp 081271001122 menemukan 2 hewan milik pemilik yang sama');

    // D. Tambah hewan baru dengan nama sama "Milo" & validasi input
    $badHewan = http_req('POST', "{$baseUrl}/api/hewan", ['nama_hewan' => '', 'no_hp' => '123'], $cookieFile);
    assert_true($badHewan['code'] === 400 && !empty($badHewan['json']['fields']), 'POST /api/hewan menolak payload tidak valid (400)');

    $newHewan = http_req('POST', "{$baseUrl}/api/hewan", [
        'nama_hewan'   => 'Milo',
        'jenis'        => 'Kucing',
        'umur'         => '7 bulan',
        'nama_pemilik' => 'Tomi Uji',
        'no_hp'        => '089911223344',
    ], $cookieFile);
    $newHewanId = (int) ($newHewan['json']['data']['id'] ?? 0);
    assert_true($newHewan['code'] === 201 && $newHewanId > 0, 'POST /api/hewan berhasil menambah "Milo" baru (201)');

    // E. Uji urutan antrean: darurat di atas, sedang & rendah tidak saling menyalip
    $antrean = http_req('GET', "{$baseUrl}/api/antrean", null, $cookieFile);
    $list = $antrean['json']['data'] ?? [];
    assert_true(
        $antrean['code'] === 200 && count($list) >= 3 &&
        $list[0]['urgensi'] === 'darurat' &&
        $list[1]['urgensi'] === 'rendah' &&
        $list[2]['urgensi'] === 'sedang',
        'Urutan antrean tepat: darurat #1, lalu rendah (datang awal) #2 di atas sedang (datang belakangan) #3'
    );

    // F. Buat kunjungan manual (simulasi tanpa AI)
    $newVisit = http_req('POST', "{$baseUrl}/api/kunjungan", [
        'hewan_id'          => $newHewanId,
        'keluhan_asli'      => 'Kucing muntah ringan sekali setelah ganti pakan baru.',
        'ringkasan_keluhan' => 'Kucing muntah ringan sekali pasca pergantian pakan.',
        'urgensi'           => 'sedang',
        'urgensi_ai'        => null,
    ], $cookieFile);
    $visitId = (int) ($newVisit['json']['data']['id'] ?? 0);
    assert_true($newVisit['code'] === 201 && $visitId > 0, 'POST /api/kunjungan manual berhasil (201)');

    // G. Larangan DELETE kunjungan (405)
    $delVisit = http_req('DELETE', "{$baseUrl}/api/kunjungan/{$visitId}", null, $cookieFile);
    assert_true($delVisit['code'] === 405, 'DELETE /api/kunjungan/{id} ditolak dengan 405 Method Not Allowed');

    // H. Ubah status -> diperiksa -> batal; pastikan hilang dari antrean tapi tetap ada di riwayat
    $upd1 = http_req('PATCH', "{$baseUrl}/api/kunjungan/{$visitId}/status", ['status' => 'diperiksa'], $cookieFile);
    assert_true($upd1['code'] === 200 && ($upd1['json']['data']['status'] ?? '') === 'diperiksa', 'PATCH status menjadi diperiksa berhasil');

    $upd2 = http_req('PATCH', "{$baseUrl}/api/kunjungan/{$visitId}/status", ['status' => 'batal'], $cookieFile);
    assert_true($upd2['code'] === 200 && ($upd2['json']['data']['status'] ?? '') === 'batal', 'PATCH status menjadi batal berhasil');

    $antreanAfter = http_req('GET', "{$baseUrl}/api/antrean", null, $cookieFile);
    $idsActive = array_map(fn($x) => $x['id'], $antreanAfter['json']['data'] ?? []);
    assert_true(!in_array($visitId, $idsActive, true), 'Kunjungan berstatus batal hilang dari daftar antrean aktif');

    $detail = http_req('GET', "{$baseUrl}/api/hewan/{$newHewanId}", null, $cookieFile);
    $riwayatIds = array_map(fn($x) => $x['id'], $detail['json']['data']['riwayat_kunjungan'] ?? []);
    assert_true($detail['code'] === 200 && in_array($visitId, $riwayatIds, true), 'Kunjungan berstatus batal tetap tersimpan di riwayat pasien');

    // I. Logout & pastikan sesi sudah dicabut
    $logout = http_req('POST', "{$baseUrl}/api/auth/logout", null, $cookieFile);
    assert_true($logout['code'] === 200, 'POST /api/auth/logout berhasil (200)');

    $meAfter = http_req('GET', "{$baseUrl}/api/auth/me", null, $cookieFile);
    assert_true($meAfter['code'] === 401, 'GET /api/auth/me setelah logout mengembalikan 401');

    // Bersihkan baris uji khusus dari DB agar seed demo tetap bersih
    $pdo = get_pdo();
    $pdo->prepare('DELETE FROM kunjungan WHERE id = :id')->execute(['id' => $visitId]);
    $pdo->prepare('DELETE FROM hewan WHERE id = :id')->execute(['id' => $newHewanId]);

    @unlink($cookieFile);
}

echo "\nRingkasan: {$passed} lulus, {$failed} gagal.\n";
exit($failed > 0 ? 1 : 0);
