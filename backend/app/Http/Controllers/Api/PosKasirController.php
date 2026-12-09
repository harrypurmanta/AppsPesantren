<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PosTransaction;
use App\Models\Santri;
use App\Services\WalletTransactionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PosKasirController extends Controller
{
    public function lookupCard(Request $request, WalletTransactionService $walletService): JsonResponse
    {
        $validated = $request->validate([
            'card_uid' => ['required', 'string'],
        ]);

        $santri = Santri::with(['kelas:id,nama', 'wallet'])
            ->where('card_uid', trim($validated['card_uid']))
            ->first();

        if (! $santri) {
            return response()->json([
                'message' => 'Kartu QR/RFID santri tidak ditemukan.',
            ], 404);
        }

        $spentToday = $walletService->getSpentToday($santri->id);
        $limit = (float) ($santri->wallet?->limit_harian ?? 0);
        $sisaKuota = $limit > 0 ? max(0, $limit - $spentToday) : (float) ($santri->wallet?->saldo ?? 0);

        return response()->json([
            'santri' => $santri,
            'spent_today' => $spentToday,
            'sisa_limit_hari_ini' => $sisaKuota,
        ]);
    }

    public function quickSantriList(Request $request): JsonResponse
    {
        $query = Santri::with(['kelas:id,nama', 'wallet'])
            ->whereNotNull('card_uid');

        if ($s = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($s) {
                $q->where('nama_lengkap', 'like', "%{$s}%")
                    ->orWhere('nis', 'like', "%{$s}%")
                    ->orWhere('card_uid', 'like', "%{$s}%");
            });
        }

        return response()->json([
            'data' => $query->orderBy('nama_lengkap')->limit(20)->get(),
        ]);
    }

    public function checkout(Request $request, WalletTransactionService $walletService): JsonResponse
    {
        $validated = $request->validate([
            'card_uid' => ['required', 'string'],
            'nominal' => ['required', 'numeric', 'min:500', 'max:1000000'],
            'pin' => ['required', 'digits:4'],
            'nama_item' => ['required', 'string', 'max:255'],
            'idempotency_key' => ['nullable', 'string', 'max:80'],
        ], [
            'pin.digits' => 'PIN santri wajib terdiri dari 4 digit angka.',
            'nominal.min' => 'Nominal belanja minimal Rp 500.',
        ]);

        $kasir = $request->user()->load('kantinTenant');

        $trx = $walletService->processPosCheckout(
            $validated['card_uid'],
            (float) $validated['nominal'],
            $validated['pin'],
            $validated['nama_item'],
            $kasir,
            $validated['idempotency_key'] ?? null
        );

        return response()->json([
            'message' => 'Transaksi pembayaran cashless berhasil! Notifikasi telah dikirim ke Wali Santri.',
            'transaction' => $trx,
        ], 201);
    }

    public function dailyRecap(Request $request): JsonResponse
    {
        $tanggal = $request->query('tanggal') ?: now()->toDateString();
        $user = $request->user();

        $query = PosTransaction::with(['santri:id,nis,nama_lengkap', 'kantinTenant:id,nama_tenant'])
            ->whereDate('created_at', $tanggal)
            ->where('status', 'success');

        if ($user->kantin_tenant_id) {
            $query->where('kantin_tenant_id', $user->kantin_tenant_id);
        }

        $list = $query->latest('id')->get();

        return response()->json([
            'tanggal' => $tanggal,
            'total_transaksi' => $list->count(),
            'total_penjualan' => (float) $list->sum('nominal'),
            'transactions' => $list,
        ]);
    }
}
