<?php

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

// Pre-flight check 1: PHP version requirement (Laravel 13 + Symfony 8 requires PHP >= 8.3)
if (PHP_VERSION_ID < 80300) {
    http_response_code(503);
    header('Content-Type: application/json; charset=UTF-8');
    echo json_encode([
        'message' => 'Server hosting saat ini masih menjalankan PHP ' . PHP_VERSION . '. Silakan ubah versi PHP domain ke PHP 8.3 atau PHP 8.4 melalui Hostinger hPanel -> Advanced -> PHP Configuration.',
    ]);
    exit;
}

// Pre-flight check 2: Composer vendor directory
if (! file_exists(__DIR__ . '/backend/vendor/autoload.php')) {
    http_response_code(503);
    header('Content-Type: application/json; charset=UTF-8');
    echo json_encode([
        'message' => 'Dependensi Laravel (backend/vendor) belum terpasang di hosting. Buka SSH Terminal Hostinger di folder domain ini lalu jalankan: bash deploy-hostinger.sh',
    ]);
    exit;
}

// Pre-flight check 3: Environment configuration file
if (! file_exists(__DIR__ . '/backend/.env')) {
    http_response_code(503);
    header('Content-Type: application/json; charset=UTF-8');
    echo json_encode([
        'message' => 'File konfigurasi backend/.env belum tersedia di hosting. Jalankan: bash deploy-hostinger.sh melalui SSH Terminal Hostinger lalu isi kredensial MySQL.',
    ]);
    exit;
}

if (file_exists($maintenance = __DIR__ . '/backend/storage/framework/maintenance.php')) {
    require $maintenance;
}

require __DIR__ . '/backend/vendor/autoload.php';

/** @var Application $app */
$app = require_once __DIR__ . '/backend/bootstrap/app.php';
$app->usePublicPath(__DIR__);

$app->handleRequest(Request::capture());
