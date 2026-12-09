<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\KantinTenant;
use App\Models\NotificationLog;
use App\Models\PosTransaction;
use App\Models\SppInvoice;
use App\Services\DocumentExportService;
use App\Services\SppBillingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportExportController extends Controller
{
    public function overview(Request $request): JsonResponse
    {
        $bulan = (int) ($request->query('bulan') ?: now()->month);
        $tahun = (int) ($request->query('tahun') ?: now()->year);
        $startDate = $request->query('start_date') ?: now()->startOfMonth()->toDateString();
        $endDate = $request->query('end_date') ?: now()->toDateString();

        $sppList = SppInvoice::with(['santri:id,nis,nama_lengkap', 'kelas:id,nama'])
            ->where('bulan', $bulan)
            ->where('tahun', $tahun)
            ->get();

        $posList = PosTransaction::with(['kantinTenant:id,kode,nama_tenant,pemilik', 'santri:id,nis,nama_lengkap'])
            ->whereBetween('created_at', [$startDate . ' 00:00:00', $endDate . ' 23:59:59'])
            ->where('status', 'success')
            ->latest('id')
            ->get();

        $settlementByTenant = KantinTenant::orderBy('nama_tenant')->get()->map(function (KantinTenant $t) use ($posList) {
            $tenantTrx = $posList->where('kantin_tenant_id', $t->id);

            return [
                'tenant_id' => $t->id,
                'kode' => $t->kode,
                'nama_tenant' => $t->nama_tenant,
                'pemilik' => $t->pemilik,
                'jumlah_transaksi' => $tenantTrx->count(),
                'total_settlement' => (float) $tenantTrx->sum('nominal'),
            ];
        });

        $recentNotifications = NotificationLog::with(['santri:id,nama_lengkap', 'wali:id,name'])
            ->latest('id')
            ->limit(15)
            ->get();

        return response()->json([
            'periode_spp' => [
                'bulan' => $bulan,
                'nama_bulan' => SppBillingService::namaBulan($bulan),
                'tahun' => $tahun,
                'total_tagihan' => (float) $sppList->sum('nominal'),
                'total_lunas' => (float) $sppList->where('status', 'paid')->sum('nominal'),
                'total_tunggakan' => (float) $sppList->where('status', 'unpaid')->sum('nominal'),
                'count_lunas' => $sppList->where('status', 'paid')->count(),
                'count_unpaid' => $sppList->where('status', 'unpaid')->count(),
                'tunggakan_list' => $sppList->where('status', 'unpaid')->values(),
            ],
            'periode_pos' => [
                'start_date' => $startDate,
                'end_date' => $endDate,
                'jumlah_transaksi' => $posList->count(),
                'total_arus_kas' => (float) $posList->sum('nominal'),
                'settlement_per_tenant' => $settlementByTenant,
                'recent_transactions' => $posList->take(20)->values(),
            ],
            'recent_notifications' => $recentNotifications,
        ]);
    }

    public function exportSppCsv(Request $request): StreamedResponse
    {
        $bulan = (int) ($request->query('bulan') ?: now()->month);
        $tahun = (int) ($request->query('tahun') ?: now()->year);

        $invoices = SppInvoice::with(['santri', 'kelas'])
            ->where('bulan', $bulan)
            ->where('tahun', $tahun)
            ->orderBy('id')
            ->get();

        $filename = sprintf('Rekap_SPP_%04d_%02d.csv', $tahun, $bulan);

        return response()->streamDownload(function () use ($invoices) {
            $out = fopen('php://output', 'w');
            // UTF-8 BOM agar Microsoft Excel langsung mengenali kolom & karakter dengan benar
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, [
                'No Tagihan',
                'NIS',
                'Nama Santri',
                'Kelas',
                'Periode',
                'Nominal (Rp)',
                'Status',
                'Metode Bayar',
                'No Kuitansi',
                'Waktu Pelunasan',
            ]);

            foreach ($invoices as $inv) {
                fputcsv($out, [
                    $inv->nomor_tagihan,
                    $inv->santri?->nis,
                    $inv->santri?->nama_lengkap,
                    $inv->kelas?->nama,
                    SppBillingService::namaBulan($inv->bulan) . ' ' . $inv->tahun,
                    (int) $inv->nominal,
                    $inv->status === 'paid' ? 'LUNAS' : 'BELUM LUNAS',
                    $inv->metode_bayar ?: '-',
                    $inv->receipt_number ?: '-',
                    $inv->paid_at ? $inv->paid_at->format('Y-m-d H:i:s') : '-',
                ]);
            }
            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function exportSppPdf(Request $request, DocumentExportService $exporter): Response
    {
        $bulan = (int) ($request->query('bulan') ?: now()->month);
        $tahun = (int) ($request->query('tahun') ?: now()->year);

        $invoices = SppInvoice::with(['santri', 'kelas'])
            ->where('bulan', $bulan)
            ->where('tahun', $tahun)
            ->orderBy('status')
            ->orderBy('id')
            ->get();

        $pdf = $exporter->generateSppReportPdfBinary($invoices, $bulan, $tahun);
        $filename = sprintf('Rekap_SPP_%04d_%02d.pdf', $tahun, $bulan);

        return response($pdf, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="' . $filename . '"',
        ]);
    }

    public function exportSppReceiptsZip(Request $request, DocumentExportService $exporter): BinaryFileResponse
    {
        $bulan = (int) ($request->query('bulan') ?: now()->month);
        $tahun = (int) ($request->query('tahun') ?: now()->year);

        $zipPath = $exporter->buildMonthlyReceiptsZip($bulan, $tahun);
        $filename = sprintf('Arsip_Kuitansi_SPP_%04d_%02d.zip', $tahun, $bulan);

        return response()->download($zipPath, $filename, [
            'Content-Type' => 'application/zip',
        ])->deleteFileAfterSend(true);
    }

    public function exportPosCsv(Request $request): StreamedResponse
    {
        $startDate = $request->query('start_date') ?: now()->startOfMonth()->toDateString();
        $endDate = $request->query('end_date') ?: now()->toDateString();

        $transactions = PosTransaction::with(['santri', 'kantinTenant', 'kasir'])
            ->whereBetween('created_at', [$startDate . ' 00:00:00', $endDate . ' 23:59:59'])
            ->where('status', 'success')
            ->orderBy('id')
            ->get();

        $filename = "Arus_Kas_Kantin_{$startDate}_sd_{$endDate}.csv";

        return response()->streamDownload(function () use ($transactions) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, [
                'Kode Transaksi',
                'Waktu',
                'Unit Kantin / Koperasi',
                'Kasir',
                'NIS Santri',
                'Nama Santri',
                'Item Belanja',
                'Nominal (Rp)',
                'Saldo Sebelum (Rp)',
                'Saldo Sesudah (Rp)',
            ]);

            foreach ($transactions as $trx) {
                fputcsv($out, [
                    $trx->kode_transaksi,
                    $trx->created_at?->format('Y-m-d H:i:s'),
                    $trx->kantinTenant?->nama_tenant ?? 'Umum',
                    $trx->kasir?->name ?? '-',
                    $trx->santri?->nis,
                    $trx->santri?->nama_lengkap,
                    $trx->nama_item,
                    (int) $trx->nominal,
                    (int) $trx->saldo_sebelum,
                    (int) $trx->saldo_sesudah,
                ]);
            }
            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function exportPosPdf(Request $request, DocumentExportService $exporter): Response
    {
        $startDate = $request->query('start_date') ?: now()->startOfMonth()->toDateString();
        $endDate = $request->query('end_date') ?: now()->toDateString();

        $transactions = PosTransaction::with(['santri', 'kantinTenant'])
            ->whereBetween('created_at', [$startDate . ' 00:00:00', $endDate . ' 23:59:59'])
            ->where('status', 'success')
            ->orderBy('id')
            ->get();

        $pdf = $exporter->generatePosReportPdfBinary($transactions, $startDate, $endDate);
        $filename = "Arus_Kas_Kantin_{$startDate}_sd_{$endDate}.pdf";

        return response($pdf, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="' . $filename . '"',
        ]);
    }
}
