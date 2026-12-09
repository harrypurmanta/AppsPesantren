<?php

namespace App\Console\Commands;

use App\Services\SppBillingService;
use Illuminate\Console\Command;

class GenerateMonthlySppCommand extends Command
{
    protected $signature = 'spp:generate-monthly {--bulan=} {--tahun=}';

    protected $description = 'Generate tagihan SPP bulanan secara otomatis untuk seluruh santri aktif (FR-07)';

    public function handle(SppBillingService $billingService): int
    {
        $bulan = (int) ($this->option('bulan') ?: now()->month);
        $tahun = (int) ($this->option('tahun') ?: now()->year);

        $result = $billingService->generateForPeriod($bulan, $tahun);

        $this->info("Tagihan SPP periode {$bulan}/{$tahun}: {$result['created']} dibuat baru, {$result['skipped']} dilewati.");

        return self::SUCCESS;
    }
}
