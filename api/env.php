<?php
declare(strict_types=1);

/**
 * Memuat variabel dari berkas .env lokal ke $_ENV dan getenv()
 * tanpa menimpa variabel lingkungan sistem yang sudah ada.
 */
function load_env(string $path): void
{
    static $loaded = [];
    if (isset($loaded[$path])) {
        return;
    }
    $loaded[$path] = true;

    if (!is_file($path) || !is_readable($path)) {
        return;
    }

    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) {
        return;
    }

    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || str_starts_with($trimmed, '#')) {
            continue;
        }
        $pos = strpos($trimmed, '=');
        if ($pos === false) {
            continue;
        }
        $key = trim(substr($trimmed, 0, $pos));
        $val = trim(substr($trimmed, $pos + 1));

        if ($key === '') {
            continue;
        }

        $len = strlen($val);
        if ($len >= 2 && (
            ($val[0] === '"' && $val[$len - 1] === '"') ||
            ($val[0] === "'" && $val[$len - 1] === "'")
        )) {
            $val = substr($val, 1, -1);
        }

        if (getenv($key) === false) {
            putenv("{$key}={$val}");
            $_ENV[$key] = $val;
        }
    }
}

function env_get(string $key, ?string $default = null): ?string
{
    $val = getenv($key);
    if ($val === false) {
        return $_ENV[$key] ?? $default;
    }
    return $val;
}
