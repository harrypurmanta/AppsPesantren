<?php

namespace App\Services;

use App\Models\Santri;
use App\Models\SppInvoice;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class SppBillingService
{
    public function __construct(
        private readonly NotificationService $notifier
    ) {}

    public function generateForPeriod(int $bulan, int $tahun): array
    {
        $santris = Santri::with('kelas')->whereNotNull('kelas_id')->get();
        $created = 0;
        $skipped = 0;

        $periodeCode = sprintf('%04d%02d', $tahun, $bulan);
        $jatuhTempo = Carbon::createFromDate($tahun, $bulan, 10)->toDateString();

        foreach ($santris as $santri) {
            $tarif = (float) ($santri->kelas?->nominal_spp ?? 0);
            if ($tarif <= 0) {
                $skipped++;
                continue;
            }

            $invoice = SppInvoice::firstOrCreate(
                [
                    'santri_id' => $santri->id,
                    'bulan' => $bulan,
                    'tahun' => $tahun,
                ],
                [
                    'nomor_tagihan' => "SPP-{$periodeCode}-{$santri->nis}",
                    'kelas_id' => $santri->kelas_id,
                    'nominal' => $tarif,
                    'status' => 'unpaid',
                    'jatuh_tempo' => $jatuhTempo,
                ]
            );

            if ($invoice->wasRecentlyCreated) {
                $created++;
            } else {
                $skipped++;
            }
        }

        return [
            'bulan' => $bulan,
            'tahun' => $tahun,
            'created' => $created,
            'skipped' => $skipped,
        ];
    }

    public function markInvoicePaid(SppInvoice $invoice, string $metodeBayar, ?string $keterangan = null): SppInvoice
    {
        $paidInvoice = DB::transaction(function () use ($invoice, $metodeBayar, $keterangan) {
            /** @var SppInvoice $locked */
            $locked = SppInvoice::where('id', $invoice->id)->lockForUpdate()->firstOrFail();

            if ($locked->status === 'paid') {
                return $locked;
            }

            $receiptNo = sprintf(
                'KWT-%04d%02d-%05d',
                $locked->tahun,
                $locked->bulan,
                $locked->id
            );

            if (SppInvoice::where('receipt_number', $receiptNo)->where('id', '!=', $locked->id)->exists()) {
                $receiptNo .= '-' . strtoupper(substr(uniqid(), -4));
            }

            $locked->update([
                'status' => 'paid',
                'paid_at' => now(),
                'metode_bayar' => $metodeBayar,
                'receipt_number' => $receiptNo,
                'keterangan' => $keterangan ?? $locked->keterangan,
            ]);

            return $locked->fresh(['santri.walis', 'kelas']);
        });

        if ($paidInvoice->santri) {
            $namaBulan = self::namaBulan($paidInvoice->bulan);
            $nominalFmt = 'Rp ' . number_format($paidInvoice->nominal, 0, ',', '.');
            $this->notifier->notifyWalisOfSantri(
                $paidInvoice->santri,
                'spp_paid',
                "Pembayaran SPP {$namaBulan} {$paidInvoice->tahun} Lunas",
                "Alhamdulillah, pembayaran SPP ananda {$paidInvoice->santri->nama_lengkap} periode {$namaBulan} {$paidInvoice->tahun} sebesar {$nominalFmt} via {$metodeBayar} telah diterima. No. Kuitansi: {$paidInvoice->receipt_number}."
            );
        }

        return $paidInvoice;
    }

    public static function namaBulan(int $bulan): string
    {
        $map = [
            1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April',
            5 => 'Mei', 6 => 'Juni', 7 => 'Juli', 8 => 'Agustus',
            9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember',
        ];

        return $map[$bulan] ?? (string) $bulan;
    }
}
