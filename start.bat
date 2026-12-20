@echo off
setlocal
chcp 65001 >nul
title Klinik Hewan - Server Lokal (PMI 1326)
cd /d "%~dp0"

set "PORT=8000"
set "URL=http://127.0.0.1:%PORT%"

:: 1. Cari executable PHP
set "PHP_BIN=php"
where php >nul 2>&1
if errorlevel 1 (
    if exist "C:\php\php.exe" (
        set "PHP_BIN=C:\php\php.exe"
    ) else (
        echo [GALAT] PHP tidak ditemukan di PATH maupun C:\php\php.exe.
        echo         Pastikan PHP 8 terpasang lalu jalankan ulang.
        pause
        exit /b 1
    )
)

:: 2. Peringatkan jika .env belum ada
if not exist ".env" (
    echo [PERINGATAN] Berkas .env belum ditemukan.
    echo              Salin .env.example menjadi .env dan isi OMNIROUTE_API_KEY.
    echo.
)

:: 3. Cek apakah MySQL (port 3306) sudah berjalan
"%PHP_BIN%" -r "$s=@fsockopen('127.0.0.1',3306,$e,$m,1); if(!$s){exit(1);} fclose($s);"
if errorlevel 1 (
    echo [PERINGATAN] MySQL di 127.0.0.1:3306 belum berjalan.
    echo              Nyalakan MySQL di Laragon agar login dan data berjalan normal.
    echo.
)

:: 4. Jika server sudah aktif di port 8000, langsung buka browser
"%PHP_BIN%" -r "$s=@fsockopen('127.0.0.1',%PORT%,$e,$m,1); if(!$s){exit(1);} fclose($s);"
if not errorlevel 1 (
    echo [INFO] Server sudah berjalan di %URL%
    echo        Membuka browser...
    start "" "%URL%"
    exit /b 0
)

echo ========================================================
echo   Klinik Hewan - Server Lokal PHP + MySQL (PMI 1326)
echo   Alamat : %URL%
echo   Login  : steve / VetSteve#2026  atau  carol / VetCarol#2026
echo   Tutup jendela ini atau tekan Ctrl+C untuk berhenti.
echo ========================================================
echo.

:: 5. Buka browser otomatis setelah server siap (tanpa hang di timeout)
if not "%NO_BROWSER%"=="1" (
    start "" /b powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Milliseconds 1000; Start-Process '%URL%'"
)

:: 6. Jalankan PHP built-in server dengan router.php
"%PHP_BIN%" -S 127.0.0.1:%PORT% router.php

if errorlevel 1 (
    echo.
    echo [GALAT] Server PHP berhenti dengan error.
    pause
)
endlocal
