<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// FR-07: Otomatis membuat tagihan SPP setiap tanggal 1 tiap bulan pukul 00:05 WIB
Schedule::command('spp:generate-monthly')->monthlyOn(1, '00:05')->withoutOverlapping();
