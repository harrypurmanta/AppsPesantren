<?php

namespace Tests\Feature;

use App\Models\Santri;
use App\Models\SppInvoice;
use App\Models\User;
use App\Models\Wallet;
use App\Models\WalletLedger;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Tests\TestCase;

class SimSantriFullModulesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_module_b_ustadz_schedule_fast_attendance_and_wali_monitoring(): void
    {
        $ustadz = User::where('role', User::ROLE_USTADZ)->firstOrFail();
        $wali = User::where('phone', '081234567890')->firstOrFail();
        $zaki = Santri::where('nis', '2026001')->firstOrFail();

        // FR-04: Ustadz menyusun jadwal baru
        $jadwalRes = $this->actingAs($ustadz)->postJson('/api/academic/jadwals', [
            'kelas_id' => $zaki->kelas_id,
            'kategori' => 'Kitab',
            'mata_pelajaran' => 'Nahwu Jurumiyah',
            'hari' => 'Senin',
            'jam_mulai' => '13:00',
            'jam_selesai' => '14:15',
            'ruangan' => 'Aula Putra',
        ]);
        $jadwalRes->assertCreated();
        $jadwalId = $jadwalRes->json('data.id');

        // FR-05: Ustadz simpan presensi cepat
        $this->actingAs($ustadz)->postJson('/api/ustadz/presensi-session', [
            'jadwal_id' => $jadwalId,
            'tanggal' => now()->toDateString(),
            'items' => [
                ['santri_id' => $zaki->id, 'status' => 'sakit', 'catatan' => 'Istirahat di UKS'],
            ],
        ])->assertOk();

        // FR-06: Ustadz kirim catatan perkembangan
        $this->actingAs($ustadz)->postJson('/api/ustadz/catatan-santris', [
            'santri_id' => $zaki->id,
            'kategori' => 'Tahfidz',
            'judul' => 'Ujian Juz 30',
            'progres_hafalan' => 'Juz 30 Lulus Mumtaz',
            'isi_catatan' => 'Bacaan sangat tartil.',
        ])->assertCreated();

        // Wali Santri memantau di dashboard anak
        $dashRes = $this->actingAs($wali)->getJson("/api/wali/santris/{$zaki->id}/dashboard");
        $dashRes->assertOk();
        $this->assertGreaterThanOrEqual(1, $dashRes->json('attendance_summary.sakit'));
        $this->assertNotEmpty($dashRes->json('catatan_ustadz'));
        $this->assertNotEmpty($dashRes->json('notifications'));
    }

    public function test_module_c_spp_cron_idempotency_webhook_settlement_and_pdf_receipt(): void
    {
        $bln = (int) now()->month;
        $thn = (int) now()->year;

        // FR-07: Jalankan command bulanan 2x -> tidak boleh duplikat tagihan
        $countBefore = SppInvoice::where('bulan', $bln)->where('tahun', $thn)->count();
        Artisan::call('spp:generate-monthly', ['--bulan' => $bln, '--tahun' => $thn]);
        Artisan::call('spp:generate-monthly', ['--bulan' => $bln, '--tahun' => $thn]);
        $countAfter = SppInvoice::where('bulan', $bln)->where('tahun', $thn)->count();
        $this->assertEquals($countBefore, $countAfter);

        // FR-08: Wali membuat order QRIS untuk tagihan Zaki yang belum lunas
        $wali = User::where('phone', '081234567890')->firstOrFail();
        $zaki = Santri::where('nis', '2026001')->firstOrFail();
        $unpaid = SppInvoice::where('santri_id', $zaki->id)->where('status', 'unpaid')->firstOrFail();

        $checkoutRes = $this->actingAs($wali)->postJson("/api/wali/spp/{$unpaid->id}/checkout", [
            'payment_channel' => 'QRIS',
        ]);
        $checkoutRes->assertCreated();
        $extId = $checkoutRes->json('order.external_id');

        // Webhook Payment Gateway masuk -> status otomatis LUNAS
        $this->postJson('/api/webhooks/payment', [
            'external_id' => $extId,
            'status' => 'settlement',
        ], [
            'X-Webhook-Token' => 'sim-santri-webhook-secret',
        ])->assertOk();

        $this->assertEquals('paid', $unpaid->fresh()->status);
        $this->assertNotNull($unpaid->fresh()->receipt_number);

        // FR-09: Unduh Kuitansi PDF
        $pdfRes = $this->actingAs($wali)->get("/api/spp/{$unpaid->id}/receipt-pdf");
        $pdfRes->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $pdfRes->headers->get('content-type'));
        $this->assertStringStartsWith('%PDF', (string) $pdfRes->getContent());
    }

    public function test_module_d_topup_minimum_acid_pos_checkout_daily_limit_and_pin_lockout(): void
    {
        $wali = User::where('phone', '081234567890')->firstOrFail();
        $kasir = User::where('role', User::ROLE_KASIR)->firstOrFail();
        $nabila = Santri::where('nis', '2026002')->firstOrFail();

        // FR-10: Top-up di bawah Rp10.000 wajib ditolak
        $this->actingAs($wali)->postJson("/api/wali/santris/{$nabila->id}/topup", [
            'nominal' => 5000,
            'payment_channel' => 'QRIS',
        ])->assertStatus(422);

        // Top-up Rp50.000 berhasil via webhook & tercatat di ledger
        $saldoAwal = (float) Wallet::where('santri_id', $nabila->id)->value('saldo');
        $topupOrder = $this->actingAs($wali)->postJson("/api/wali/santris/{$nabila->id}/topup", [
            'nominal' => 50000,
            'payment_channel' => 'VA_BSI',
        ])->assertCreated()->json('order.external_id');

        $this->actingAs($wali)->postJson("/api/wali/payment-orders/{$topupOrder}/simulate-pay")->assertOk();
        $this->assertEquals($saldoAwal + 50000, (float) Wallet::where('santri_id', $nabila->id)->value('saldo'));

        // FR-12: Belanja kantin Rp12.000 (dalam limit harian Rp20.000) dengan PIN 1234 -> Berhasil
        $posRes = $this->actingAs($kasir)->postJson('/api/kasir/checkout', [
            'card_uid' => $nabila->card_uid,
            'nominal' => 12000,
            'pin' => '1234',
            'nama_item' => 'Nasi Ayam + Jus',
            'idempotency_key' => 'TEST-IDEM-001',
        ]);
        $posRes->assertCreated();
        $this->assertEquals($saldoAwal + 50000, (float) $posRes->json('transaction.saldo_sebelum'));
        $this->assertEquals($saldoAwal + 38000, (float) $posRes->json('transaction.saldo_sesudah'));

        // Belanja lagi Rp10.000 di hari yang sama (12.000 + 10.000 = 22.000 > limit 20.000) -> Ditolak!
        $this->actingAs($kasir)->postJson('/api/kasir/checkout', [
            'card_uid' => $nabila->card_uid,
            'nominal' => 10000,
            'pin' => '1234',
            'nama_item' => 'Es Krim',
        ])->assertStatus(422);

        // Pastikan saldo tidak berkurang saat gagal limit harian
        $this->assertEquals($saldoAwal + 38000, (float) Wallet::where('santri_id', $nabila->id)->value('saldo'));

        // Salah PIN 5x otomatis memblokir kartu
        for ($i = 1; $i <= 5; $i++) {
            $this->actingAs($kasir)->postJson('/api/kasir/checkout', [
                'card_uid' => $nabila->card_uid,
                'nominal' => 2000,
                'pin' => '0000',
                'nama_item' => 'Uji Salah PIN',
            ])->assertStatus(422);
        }

        $this->assertEquals('blocked_parent', $nabila->fresh()->card_status);

        // Verify ledger consistency
        $latestLedger = WalletLedger::where('wallet_id', $nabila->wallet->id)->latest('id')->firstOrFail();
        $this->assertEquals((float) $nabila->wallet->fresh()->saldo, (float) $latestLedger->saldo_sesudah);
    }

    public function test_module_e_admin_exports_csv_pdf_and_monthly_receipts_zip(): void
    {
        $admin = User::where('role', User::ROLE_SUPER_ADMIN)->firstOrFail();
        $bln = (int) now()->month;
        $thn = (int) now()->year;

        $this->actingAs($admin)
            ->get("/api/admin/reports/spp/export-csv?bulan={$bln}&tahun={$thn}")
            ->assertOk();

        $sppPdf = $this->actingAs($admin)
            ->get("/api/admin/reports/spp/export-pdf?bulan={$bln}&tahun={$thn}");
        $sppPdf->assertOk();
        $this->assertStringStartsWith('%PDF', (string) $sppPdf->getContent());

        $zipRes = $this->actingAs($admin)
            ->get("/api/admin/reports/spp/export-zip?bulan={$bln}&tahun={$thn}");
        $zipRes->assertOk();
        $zipFile = $zipRes->getFile();
        $this->assertFileExists($zipFile->getPathname());
        @unlink($zipFile->getPathname());

        $this->actingAs($admin)
            ->get('/api/admin/reports/pos/export-csv')
            ->assertOk();

        $posPdf = $this->actingAs($admin)
            ->get('/api/admin/reports/pos/export-pdf');
        $posPdf->assertOk();
        $this->assertStringStartsWith('%PDF', (string) $posPdf->getContent());
    }
}
