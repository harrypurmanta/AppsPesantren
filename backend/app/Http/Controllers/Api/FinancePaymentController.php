<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CatatanSantri;
use App\Models\Jadwal;
use App\Models\NotificationLog;
use App\Models\PaymentOrder;
use App\Models\Presensi;
use App\Models\Santri;
use App\Models\SppInvoice;
use App\Models\User;
use App\Models\Wallet;
use App\Models\WalletLedger;
use App\Services\DocumentExportService;
use App\Services\SppBillingService;
use App\Services\WalletTransactionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class FinancePaymentController extends Controller
{
    private const CHANNELS = ['QRIS', 'VA_BSI', 'VA_BRI', 'VA_MANDIRI'];

    public function waliChildDashboard(
        Request $request,
        int $santriId,
        WalletTransactionService $walletService
    ): JsonResponse {
        /** @var Santri $santri */
        $santri = $request->user()
            ->santris()
            ->with(['kelas.waliKelas:id,name', 'kamar.musyrif:id,name', 'wallet'])
            ->where('santris.id', $santriId)
            ->firstOrFail();

        $hariMap = [
            1 => 'Senin', 2 => 'Selasa', 3 => 'Rabu', 4 => 'Kamis',
            5 => 'Jumat', 6 => 'Sabtu', 7 => 'Ahad',
        ];
        $hariIni = $hariMap[(int) now()->dayOfWeekIso] ?? 'Senin';

        $jadwalHariIni = $santri->kelas_id
            ? Jadwal::with('ustadz:id,name')
                ->where('kelas_id', $santri->kelas_id)
                ->where('hari', $hariIni)
                ->orderBy('jam_mulai')
                ->get()
            : collect();

        $jadwalSemua = $santri->kelas_id
            ? Jadwal::with('ustadz:id,name')
                ->where('kelas_id', $santri->kelas_id)
                ->orderBy('jam_mulai')
                ->get()
            : collect();

        $bulanIni = (int) now()->month;
        $tahunIni = (int) now()->year;

        $presensiBulanIni = Presensi::where('santri_id', $santri->id)
            ->whereMonth('tanggal', $bulanIni)
            ->whereYear('tanggal', $tahunIni)
            ->get();

        $totalSesi = $presensiBulanIni->count();
        $hadirCount = $presensiBulanIni->where('status', 'hadir')->count();
        $sakitCount = $presensiBulanIni->where('status', 'sakit')->count();
        $izinCount = $presensiBulanIni->where('status', 'izin')->count();
        $alfaCount = $presensiBulanIni->where('status', 'alfa')->count();
        $persentase = $totalSesi > 0 ? round(($hadirCount / $totalSesi) * 100, 1) : 100.0;

        $recentPresensis = Presensi::with('jadwal:id,mata_pelajaran,kategori,jam_mulai')
            ->where('santri_id', $santri->id)
            ->latest('tanggal')
            ->latest('id')
            ->limit(15)
            ->get();

        $catatanUstadz = CatatanSantri::with('ustadz:id,name')
            ->where('santri_id', $santri->id)
            ->latest('tanggal')
            ->latest('id')
            ->limit(15)
            ->get();

        $sppInvoices = SppInvoice::with('kelas:id,nama')
            ->where('santri_id', $santri->id)
            ->orderByDesc('tahun')
            ->orderByDesc('bulan')
            ->get();

        $wallet = Wallet::firstOrCreate(
            ['santri_id' => $santri->id],
            ['saldo' => 0, 'limit_harian' => 15000]
        );

        $spentToday = $walletService->getSpentToday($santri->id);
        $limitHarian = (float) $wallet->limit_harian;
        $remainingQuota = $limitHarian > 0 ? max(0, $limitHarian - $spentToday) : null;

        $ledgers = WalletLedger::where('wallet_id', $wallet->id)
            ->latest('id')
            ->limit(30)
            ->get();

        $pendingOrders = PaymentOrder::where('santri_id', $santri->id)
            ->where('status', 'pending')
            ->latest('id')
            ->get();

        $notifications = NotificationLog::where('santri_id', $santri->id)
            ->where('wali_id', $request->user()->id)
            ->latest('id')
            ->limit(20)
            ->get();

        return response()->json([
            'santri' => $santri,
            'hari_ini' => $hariIni,
            'jadwal_hari_ini' => $jadwalHariIni,
            'jadwal_mingguan' => $jadwalSemua,
            'attendance_summary' => [
                'bulan' => SppBillingService::namaBulan($bulanIni),
                'tahun' => $tahunIni,
                'total_sesi' => $totalSesi,
                'hadir' => $hadirCount,
                'sakit' => $sakitCount,
                'izin' => $izinCount,
                'alfa' => $alfaCount,
                'persentase_hadir' => $persentase,
            ],
            'recent_presensis' => $recentPresensis,
            'catatan_ustadz' => $catatanUstadz,
            'spp_invoices' => $sppInvoices,
            'wallet_stats' => [
                'saldo' => (float) $wallet->saldo,
                'limit_harian' => $limitHarian,
                'spent_today' => $spentToday,
                'remaining_daily_quota' => $remainingQuota,
            ],
            'wallet_ledgers' => $ledgers,
            'pending_orders' => $pendingOrders,
            'notifications' => $notifications,
        ]);
    }

    public function createSppCheckout(Request $request, int $invoiceId): JsonResponse
    {
        $validated = $request->validate([
            'payment_channel' => ['required', Rule::in(self::CHANNELS)],
        ]);

        $invoice = SppInvoice::findOrFail($invoiceId);

        // Pastikan wali memiliki akses terhadap santri ini
        $ownsChild = $request->user()->santris()->where('santris.id', $invoice->santri_id)->exists();
        if (! $ownsChild) {
            return response()->json(['message' => 'Tagihan ini bukan milik putra/putri Anda.'], 403);
        }

        if ($invoice->status === 'paid') {
            return response()->json(['message' => 'Tagihan SPP ini sudah berstatus Lunas.'], 422);
        }

        $extId = 'PG-SPP-' . now()->format('YmdHis') . '-' . strtoupper(Str::random(5));
        $code = $this->buildSimulatedPaymentCode($validated['payment_channel'], $invoice->santri_id);

        $order = PaymentOrder::create([
            'external_id' => $extId,
            'wali_id' => $request->user()->id,
            'santri_id' => $invoice->santri_id,
            'purpose' => 'spp',
            'spp_invoice_id' => $invoice->id,
            'payment_channel' => $validated['payment_channel'],
            'va_or_qr_code' => $code,
            'nominal' => $invoice->nominal,
            'status' => 'pending',
        ]);

        return response()->json([
            'message' => 'Instruksi pembayaran SPP berhasil dibuat.',
            'order' => $order,
        ], 201);
    }

    public function createWalletTopupOrder(Request $request, int $santriId): JsonResponse
    {
        // FR-10: Minimal Rp10.000
        $validated = $request->validate([
            'nominal' => ['required', 'numeric', 'min:10000', 'max:10000000'],
            'payment_channel' => ['required', Rule::in(self::CHANNELS)],
        ], [
            'nominal.min' => 'Nominal top-up saldo uang jajan minimal Rp 10.000.',
        ]);

        $santri = $request->user()->santris()->where('santris.id', $santriId)->firstOrFail();

        $extId = 'PG-TOPUP-' . now()->format('YmdHis') . '-' . strtoupper(Str::random(5));
        $code = $this->buildSimulatedPaymentCode($validated['payment_channel'], $santri->id);

        $order = PaymentOrder::create([
            'external_id' => $extId,
            'wali_id' => $request->user()->id,
            'santri_id' => $santri->id,
            'purpose' => 'topup',
            'payment_channel' => $validated['payment_channel'],
            'va_or_qr_code' => $code,
            'nominal' => (float) $validated['nominal'],
            'status' => 'pending',
        ]);

        return response()->json([
            'message' => 'Instruksi pembayaran Top-Up berhasil dibuat.',
            'order' => $order,
        ], 201);
    }

    public function simulateWebhookForOrder(
        Request $request,
        string $externalId,
        SppBillingService $sppService,
        WalletTransactionService $walletService
    ): JsonResponse {
        $order = PaymentOrder::where('external_id', $externalId)->firstOrFail();

        if ($request->user()->role === User::ROLE_WALI && $order->wali_id !== $request->user()->id) {
            return response()->json(['message' => 'Akses tidak diizinkan.'], 403);
        }

        $settled = $this->settlePaymentOrder($order->external_id, [
            'simulated_by' => $request->user()->id,
            'settled_at' => now()->toIso8601String(),
        ], $sppService, $walletService);

        return response()->json([
            'message' => 'Pembayaran terverifikasi via Webhook! Status otomatis diperbarui.',
            'order' => $settled,
        ]);
    }

    public function handlePaymentWebhook(
        Request $request,
        SppBillingService $sppService,
        WalletTransactionService $walletService
    ): JsonResponse {
        $expectedSecret = config('services.payment_gateway.webhook_secret', 'sim-santri-webhook-secret');
        $providedSecret = $request->header('X-Webhook-Token') ?: $request->input('webhook_token');

        if ($expectedSecret && $providedSecret !== $expectedSecret) {
            return response()->json(['message' => 'Invalid webhook signature/token.'], 401);
        }

        $validated = $request->validate([
            'external_id' => ['required', 'string', 'exists:payment_orders,external_id'],
            'status' => ['required', 'string'],
        ]);

        if (! in_array(strtolower($validated['status']), ['paid', 'settlement', 'capture', 'success'], true)) {
            return response()->json(['message' => 'Status ignored.']);
        }

        $settled = $this->settlePaymentOrder(
            $validated['external_id'],
            $request->all(),
            $sppService,
            $walletService
        );

        return response()->json([
            'message' => 'Webhook processed.',
            'order' => $settled,
        ]);
    }

    private function settlePaymentOrder(
        string $externalId,
        array $payload,
        SppBillingService $sppService,
        WalletTransactionService $walletService
    ): PaymentOrder {
        return DB::transaction(function () use ($externalId, $payload, $sppService, $walletService) {
            /** @var PaymentOrder $locked */
            $locked = PaymentOrder::where('external_id', $externalId)->lockForUpdate()->firstOrFail();

            if ($locked->status === 'paid') {
                return $locked;
            }

            $locked->update([
                'status' => 'paid',
                'paid_at' => now(),
                'webhook_payload' => $payload,
            ]);

            if ($locked->purpose === 'spp' && $locked->spp_invoice_id) {
                $invoice = SppInvoice::findOrFail($locked->spp_invoice_id);
                $sppService->markInvoicePaid(
                    $invoice,
                    $locked->payment_channel,
                    "Lunas otomatis via Webhook ({$locked->external_id})"
                );
            } elseif ($locked->purpose === 'topup') {
                $santri = Santri::withTrashed()->findOrFail($locked->santri_id);
                $walletService->creditTopup(
                    $santri,
                    (float) $locked->nominal,
                    'topup_online',
                    "Top-Up Online via {$locked->payment_channel} ({$locked->external_id})",
                    'payment_order',
                    $locked->id,
                    $locked->wali_id
                );
            }

            return $locked->fresh(['sppInvoice']);
        });
    }

    public function downloadSppReceiptPdf(
        Request $request,
        int $invoiceId,
        DocumentExportService $exporter
    ): Response|JsonResponse {
        $invoice = SppInvoice::with(['santri.walis', 'kelas'])->findOrFail($invoiceId);

        if ($request->user()->role === User::ROLE_WALI) {
            $owns = $request->user()->santris()->where('santris.id', $invoice->santri_id)->exists();
            if (! $owns) {
                return response()->json(['message' => 'Akses kuitansi ditolak.'], 403);
            }
        } elseif ($request->user()->role !== User::ROLE_SUPER_ADMIN) {
            return response()->json(['message' => 'Akses ditolak.'], 403);
        }

        if ($invoice->status !== 'paid') {
            return response()->json(['message' => 'Kuitansi hanya tersedia untuk tagihan yang sudah Lunas.'], 422);
        }

        $pdfBinary = $exporter->generateSppReceiptPdfBinary($invoice);
        $filename = ($invoice->receipt_number ?: $invoice->nomor_tagihan) . '.pdf';

        return response($pdfBinary, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="' . $filename . '"',
        ]);
    }

    // ==================== ADMIN FINANCE ENDPOINTS ====================

    public function adminIndexSpp(Request $request): JsonResponse
    {
        $bulan = (int) ($request->query('bulan') ?: now()->month);
        $tahun = (int) ($request->query('tahun') ?: now()->year);

        $query = SppInvoice::with(['santri:id,nis,nama_lengkap,kelas_id', 'kelas:id,nama'])
            ->where('bulan', $bulan)
            ->where('tahun', $tahun);

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        if ($kelasId = $request->query('kelas_id')) {
            $query->where('kelas_id', $kelasId);
        }

        $invoices = $query->orderBy('status')->orderBy('id')->get();

        $allPeriod = SppInvoice::where('bulan', $bulan)->where('tahun', $tahun)->get();

        return response()->json([
            'bulan' => $bulan,
            'tahun' => $tahun,
            'summary' => [
                'total_tagihan' => (float) $allPeriod->sum('nominal'),
                'total_lunas' => (float) $allPeriod->where('status', 'paid')->sum('nominal'),
                'total_tunggakan' => (float) $allPeriod->where('status', 'unpaid')->sum('nominal'),
                'jumlah_lunas' => $allPeriod->where('status', 'paid')->count(),
                'jumlah_belum_lunas' => $allPeriod->where('status', 'unpaid')->count(),
            ],
            'data' => $invoices,
        ]);
    }

    public function adminGenerateSpp(Request $request, SppBillingService $sppService): JsonResponse
    {
        $validated = $request->validate([
            'bulan' => ['required', 'integer', 'min:1', 'max:12'],
            'tahun' => ['required', 'integer', 'min:2020', 'max:2100'],
        ]);

        $res = $sppService->generateForPeriod((int) $validated['bulan'], (int) $validated['tahun']);

        return response()->json([
            'message' => "Generate tagihan SPP selesai: {$res['created']} tagihan baru dibuat, {$res['skipped']} sudah ada.",
            'result' => $res,
        ]);
    }

    public function adminMarkSppPaidCash(
        Request $request,
        int $invoiceId,
        SppBillingService $sppService
    ): JsonResponse {
        $invoice = SppInvoice::findOrFail($invoiceId);
        if ($invoice->status === 'paid') {
            return response()->json(['message' => 'Tagihan ini sudah lunas.'], 422);
        }

        $paid = $sppService->markInvoicePaid(
            $invoice,
            'TUNAI_TU',
            "Pelunasan tunai di Tata Usaha oleh {$request->user()->name}"
        );

        return response()->json([
            'message' => 'Tagihan SPP berhasil dilunasi secara tunai & kuitansi diterbitkan.',
            'data' => $paid,
        ]);
    }

    public function adminCashTopupWallet(
        Request $request,
        int $santriId,
        WalletTransactionService $walletService
    ): JsonResponse {
        $validated = $request->validate([
            'nominal' => ['required', 'numeric', 'min:10000', 'max:10000000'],
            'keterangan' => ['nullable', 'string', 'max:255'],
        ]);

        $santri = Santri::findOrFail($santriId);
        $ket = $validated['keterangan'] ?: "Top-up tunai loket TU oleh {$request->user()->name}";

        $ledger = $walletService->creditTopup(
            $santri,
            (float) $validated['nominal'],
            'topup_cash',
            $ket,
            'admin_cash',
            null,
            $request->user()->id
        );

        return response()->json([
            'message' => 'Top-up saldo tunai berhasil dicatat ke ledger santri.',
            'ledger' => $ledger,
        ]);
    }

    private function buildSimulatedPaymentCode(string $channel, int $santriId): string
    {
        if ($channel === 'QRIS') {
            return '00020101021226580014ID.SIMSANTRI.QR011893600914' . str_pad((string) $santriId, 6, '0', STR_PAD_LEFT) . random_int(1000, 9999);
        }
        $prefix = match ($channel) {
            'VA_BSI' => '9008',
            'VA_BRI' => '8881',
            'VA_MANDIRI' => '8902',
            default => '8000',
        };

        return $prefix . str_pad((string) $santriId, 6, '0', STR_PAD_LEFT) . random_int(100000, 999999);
    }
}
