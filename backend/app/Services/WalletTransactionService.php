<?php

namespace App\Services;

use App\Models\PosTransaction;
use App\Models\Santri;
use App\Models\User;
use App\Models\Wallet;
use App\Models\WalletLedger;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class WalletTransactionService
{
    public function __construct(
        private readonly NotificationService $notifier
    ) {}

    public function getSpentToday(int $santriId): float
    {
        return (float) PosTransaction::query()
            ->where('santri_id', $santriId)
            ->where('status', 'success')
            ->whereDate('created_at', now()->toDateString())
            ->sum('nominal');
    }

    public function creditTopup(
        Santri $santri,
        float $nominal,
        string $category,
        string $keterangan,
        ?string $refType = null,
        ?int $refId = null,
        ?int $createdBy = null
    ): WalletLedger {
        $ledger = DB::transaction(function () use ($santri, $nominal, $category, $keterangan, $refType, $refId, $createdBy) {
            Wallet::firstOrCreate(
                ['santri_id' => $santri->id],
                ['saldo' => 0, 'limit_harian' => 15000]
            );

            /** @var Wallet $wallet */
            $wallet = Wallet::where('santri_id', $santri->id)->lockForUpdate()->firstOrFail();

            $saldoSebelum = (float) $wallet->saldo;
            $saldoSesudah = $saldoSebelum + $nominal;

            $wallet->update([
                'saldo' => $saldoSesudah,
            ]);

            return WalletLedger::create([
                'wallet_id' => $wallet->id,
                'direction' => 'credit',
                'category' => $category,
                'nominal' => $nominal,
                'saldo_sebelum' => $saldoSebelum,
                'saldo_sesudah' => $saldoSesudah,
                'reference_type' => $refType,
                'reference_id' => $refId,
                'created_by' => $createdBy,
                'keterangan' => $keterangan,
            ]);
        });

        $nominalFmt = 'Rp ' . number_format($nominal, 0, ',', '.');
        $saldoFmt = 'Rp ' . number_format($ledger->saldo_sesudah, 0, ',', '.');
        $this->notifier->notifyWalisOfSantri(
            $santri,
            'topup_success',
            'Top-Up Saldo Uang Jajan Berhasil',
            "Saldo dompet ananda {$santri->nama_lengkap} bertambah {$nominalFmt} ({$keterangan}). Saldo saat ini: {$saldoFmt}."
        );

        return $ledger;
    }

    public function processPosCheckout(
        string $cardUid,
        float $nominal,
        string $pin,
        string $namaItem,
        User $kasir,
        ?string $idempotencyKey = null
    ): PosTransaction {
        if ($idempotencyKey) {
            $existing = PosTransaction::where('idempotency_key', $idempotencyKey)->first();
            if ($existing) {
                return $existing->load(['santri.kelas', 'kantinTenant']);
            }
        }

        $santriCheck = Santri::where('card_uid', trim($cardUid))->first();
        if (! $santriCheck) {
            throw ValidationException::withMessages([
                'card_uid' => ['Kartu QR/RFID santri tidak terdaftar.'],
            ]);
        }

        if ($santriCheck->card_status !== 'active') {
            throw ValidationException::withMessages([
                'card_uid' => ['Kartu santri sedang diblokir sementara atau dilaporkan hilang oleh Wali Santri.'],
            ]);
        }

        if (! $santriCheck->pin_hash || ! Hash::check($pin, $santriCheck->pin_hash)) {
            $attempts = $santriCheck->pin_failed_attempts + 1;
            $updates = ['pin_failed_attempts' => $attempts];
            $msg = "PIN 4-digit tidak sesuai (percobaan ke-{$attempts} dari 5).";

            if ($attempts >= 5) {
                $updates['card_status'] = 'blocked_parent';
                $msg = 'PIN salah 5 kali berturut-turut. Kartu otomatis diblokir demi keamanan.';
            }
            $santriCheck->update($updates);

            if ($attempts >= 5) {
                $this->notifier->notifyWalisOfSantri(
                    $santriCheck,
                    'card_security',
                    'Peringatan Keamanan Kartu Santri',
                    "Kartu jajan ananda {$santriCheck->nama_lengkap} otomatis diblokir karena salah memasukkan PIN 5 kali di kantin."
                );
            }

            throw ValidationException::withMessages([
                'pin' => [$msg],
            ]);
        }

        $trx = DB::transaction(function () use ($santriCheck, $nominal, $namaItem, $kasir, $idempotencyKey) {
            /** @var Santri $santri */
            $santri = Santri::where('id', $santriCheck->id)->lockForUpdate()->firstOrFail();

            Wallet::firstOrCreate(
                ['santri_id' => $santri->id],
                ['saldo' => 0, 'limit_harian' => 15000]
            );

            /** @var Wallet $wallet */
            $wallet = Wallet::where('santri_id', $santri->id)->lockForUpdate()->firstOrFail();

            if ($santri->pin_failed_attempts > 0) {
                $santri->update(['pin_failed_attempts' => 0]);
            }

            $saldoSebelum = (float) $wallet->saldo;
            if ($saldoSebelum < $nominal) {
                $sisaFmt = 'Rp ' . number_format($saldoSebelum, 0, ',', '.');
                throw ValidationException::withMessages([
                    'nominal' => ["Saldo santri tidak mencukupi. Sisa saldo saat ini: {$sisaFmt}."],
                ]);
            }

            $spentToday = (float) PosTransaction::query()
                ->where('santri_id', $santri->id)
                ->where('status', 'success')
                ->whereDate('created_at', now()->toDateString())
                ->sum('nominal');

            $limitHarian = (float) $wallet->limit_harian;
            if ($limitHarian > 0 && ($spentToday + $nominal) > $limitHarian) {
                $sisaKuota = max(0, $limitHarian - $spentToday);
                $kuotaFmt = 'Rp ' . number_format($sisaKuota, 0, ',', '.');
                throw ValidationException::withMessages([
                    'nominal' => ["Transaksi melebihi Limit Belanja Harian santri. Sisa kuota belanja hari ini: {$kuotaFmt}."],
                ]);
            }

            $saldoSesudah = $saldoSebelum - $nominal;

            $wallet->update([
                'saldo' => $saldoSesudah,
            ]);

            $kode = 'POS-' . now()->format('YmdHis') . '-' . strtoupper(Str::random(4));

            $posTrx = PosTransaction::create([
                'kode_transaksi' => $kode,
                'idempotency_key' => $idempotencyKey ?: null,
                'santri_id' => $santri->id,
                'kantin_tenant_id' => $kasir->kantin_tenant_id,
                'kasir_id' => $kasir->id,
                'nama_item' => $namaItem,
                'nominal' => $nominal,
                'saldo_sebelum' => $saldoSebelum,
                'saldo_sesudah' => $saldoSesudah,
                'status' => 'success',
            ]);

            $namaKantin = $kasir->kantinTenant?->nama_tenant ?? 'Kantin/Koperasi Pesantren';

            WalletLedger::create([
                'wallet_id' => $wallet->id,
                'direction' => 'debit',
                'category' => 'pos_purchase',
                'nominal' => $nominal,
                'saldo_sebelum' => $saldoSebelum,
                'saldo_sesudah' => $saldoSesudah,
                'reference_type' => 'pos_transaction',
                'reference_id' => $posTrx->id,
                'created_by' => $kasir->id,
                'keterangan' => "{$namaKantin}: {$namaItem}",
            ]);

            return $posTrx->load(['santri.walis', 'santri.kelas', 'kantinTenant']);
        });

        if ($trx->santri) {
            $namaKantin = $trx->kantinTenant?->nama_tenant ?? 'Kantin Pesantren';
            $nominalFmt = 'Rp ' . number_format($trx->nominal, 0, ',', '.');
            $sisaFmt = 'Rp ' . number_format($trx->saldo_sesudah, 0, ',', '.');
            $waktu = $trx->created_at?->format('d/m/Y H:i') ?? now()->format('d/m/Y H:i');

            $this->notifier->notifyWalisOfSantri(
                $trx->santri,
                'pos_purchase',
                'Transaksi Belanja Kantin Santri',
                "[{$waktu}] Ananda {$trx->santri->nama_lengkap} berbelanja \"{$trx->nama_item}\" di {$namaKantin} sebesar {$nominalFmt}. Sisa saldo: {$sisaFmt}."
            );
        }

        return $trx;
    }
}
