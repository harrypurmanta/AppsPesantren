<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Kelas;
use App\Models\Santri;
use App\Models\Wallet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class PortalController extends Controller
{
    public function updateWaliCardSettings(Request $request, int $santriId): JsonResponse
    {
        $santri = $request->user()
            ->santris()
            ->where('santris.id', $santriId)
            ->firstOrFail();

        $validated = $request->validate([
            'limit_harian' => ['required', 'numeric', 'min:0'],
            'card_status' => ['required', Rule::in(['active', 'blocked_parent'])],
        ]);

        DB::transaction(function () use ($santri, $validated) {
            $santri->update([
                'card_status' => $validated['card_status'],
            ]);

            Wallet::firstOrCreate(
                ['santri_id' => $santri->id],
                ['saldo' => 0, 'limit_harian' => 15000]
            )->update([
                'limit_harian' => (float) $validated['limit_harian'],
            ]);
        });

        return response()->json([
            'message' => 'Pengaturan kartu dan limit harian berhasil diperbarui.',
            'santri' => $santri->fresh(['kelas', 'kamar', 'wallet']),
        ]);
    }

    public function ustadzOverview(Request $request): JsonResponse
    {
        $userId = $request->user()->id;

        $kelas = Kelas::with(['santris:id,nis,nama_lengkap,kelas_id'])
            ->where('wali_kelas_id', $userId)
            ->orderBy('nama')
            ->get();

        if ($kelas->isEmpty()) {
            $kelas = Kelas::with(['santris:id,nis,nama_lengkap,kelas_id'])->orderBy('nama')->get();
        }

        return response()->json([
            'kelas' => $kelas,
        ]);
    }

    public function kasirLookupCard(Request $request): JsonResponse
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

        return response()->json([
            'santri' => $santri,
        ]);
    }
}
