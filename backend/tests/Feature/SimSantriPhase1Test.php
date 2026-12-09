<?php

namespace Tests\Feature;

use App\Models\Santri;
use App\Models\User;
use App\Models\Wallet;
use App\Models\WalletLedger;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SimSantriPhase1Test extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_login_supports_both_phone_and_email_and_enforces_rbac(): void
    {
        // Login via Nomor HP (FR-01)
        $resPhone = $this->postJson('/api/auth/login', [
            'identifier' => '0811000001',
            'password' => 'password123',
        ]);
        $resPhone->assertOk()
            ->assertJsonPath('user.role', User::ROLE_SUPER_ADMIN)
            ->assertJsonStructure(['token', 'user']);

        // Login via Email (FR-01)
        $resWali = $this->postJson('/api/auth/login', [
            'identifier' => 'wali@pesantren.id',
            'password' => 'password123',
        ]);
        $resWali->assertOk()
            ->assertJsonPath('user.role', User::ROLE_WALI);

        $waliToken = $resWali->json('token');

        // Wali Santri ditolak mengakses endpoint Super Admin (RBAC 403)
        $this->withToken($waliToken)
            ->getJson('/api/admin/summary')
            ->assertForbidden();
    }

    public function test_wali_santri_has_multi_child_access_and_can_manage_own_child_card(): void
    {
        // FR-02: 1 akun Wali terhubung ke 2 anak
        $res = $this->postJson('/api/auth/login', [
            'identifier' => '081234567890',
            'password' => 'password123',
        ]);
        $res->assertOk();
        $santris = $res->json('user.santris');
        $this->assertCount(2, $santris);

        $token = $res->json('token');
        $ownChildId = $santris[0]['id'];

        // FR-11: Ubah limit harian & blokir kartu sementara
        $updateRes = $this->withToken($token)->putJson("/api/wali/santris/{$ownChildId}/card-settings", [
            'limit_harian' => 25000,
            'card_status' => 'blocked_parent',
        ]);
        $updateRes->assertOk()
            ->assertJsonPath('santri.card_status', 'blocked_parent')
            ->assertJsonPath('santri.wallet.limit_harian', 25000);

        // Tidak boleh mengubah kartu anak milik wali lain
        $otherChild = Santri::where('nis', '2026003')->firstOrFail();
        $this->withToken($token)->putJson("/api/wali/santris/{$otherChild->id}/card-settings", [
            'limit_harian' => 50000,
            'card_status' => 'active',
        ])->assertNotFound();
    }

    public function test_soft_delete_master_santri_preserves_wallet_and_ledger_history_and_can_restore(): void
    {
        $admin = User::where('role', User::ROLE_SUPER_ADMIN)->firstOrFail();

        // Buat santri baru dengan saldo awal Rp100.000
        $createRes = $this->actingAs($admin)->postJson('/api/admin/santris', [
            'nis' => '2026999',
            'nama_lengkap' => 'Santri Uji Ledger',
            'jenis_kelamin' => 'L',
            'card_uid' => 'SNT-999999',
            'pin' => '4321',
            'saldo_awal' => 100000,
            'limit_harian' => 15000,
        ]);
        $createRes->assertCreated();
        $santriId = $createRes->json('data.id');

        // FR-03: Soft delete santri
        $this->actingAs($admin)
            ->deleteJson("/api/admin/santris/{$santriId}")
            ->assertOk();

        $this->assertSoftDeleted('santris', ['id' => $santriId]);

        // Pastikan dompet & riwayat ledger tetap utuh
        $wallet = Wallet::where('santri_id', $santriId)->first();
        $this->assertNotNull($wallet);
        $this->assertEquals(100000.0, $wallet->saldo);
        $this->assertEquals(1, WalletLedger::where('wallet_id', $wallet->id)->count());

        // Restore santri
        $this->actingAs($admin)
            ->postJson("/api/admin/santris/{$santriId}/restore")
            ->assertOk();

        $this->assertNotSoftDeleted('santris', ['id' => $santriId]);
    }

    public function test_kasir_can_lookup_santri_card_uid(): void
    {
        $kasir = User::where('role', User::ROLE_KASIR)->firstOrFail();

        $this->actingAs($kasir)
            ->getJson('/api/kasir/lookup-card?card_uid=SNT-100001')
            ->assertOk()
            ->assertJsonPath('santri.nis', '2026001');
    }
}
