<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Kamar;
use App\Models\KantinTenant;
use App\Models\Kelas;
use App\Models\Santri;
use App\Models\User;
use App\Models\Wallet;
use App\Models\WalletLedger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class AdminMasterController extends Controller
{
    public function summary(): JsonResponse
    {
        $activeSantriIds = Santri::query()->pluck('id');

        return response()->json([
            'total_santri' => $activeSantriIds->count(),
            'santri_putra' => Santri::where('jenis_kelamin', 'L')->count(),
            'santri_putri' => Santri::where('jenis_kelamin', 'P')->count(),
            'total_saldo_wallet' => (float) Wallet::whereIn('santri_id', $activeSantriIds)->sum('saldo'),
            'total_kelas' => Kelas::count(),
            'total_kamar' => Kamar::count(),
            'total_kapasitas_kamar' => (int) Kamar::sum('kapasitas'),
            'total_kantin' => KantinTenant::count(),
            'total_wali' => User::where('role', User::ROLE_WALI)->count(),
            'total_ustadz' => User::where('role', User::ROLE_USTADZ)->count(),
            'total_trashed_santri' => Santri::onlyTrashed()->count(),
            'recent_santris' => Santri::with(['kelas', 'kamar', 'wallet', 'walis:id,name,phone'])
                ->latest()
                ->limit(6)
                ->get(),
        ]);
    }

    public function masterOptions(): JsonResponse
    {
        return response()->json([
            'kelas' => Kelas::orderBy('nama')->get(['id', 'kode', 'nama', 'nominal_spp']),
            'kamars' => Kamar::orderBy('nama_asrama')->orderBy('nomor_kamar')->get(['id', 'kode', 'nama_asrama', 'nomor_kamar', 'gender']),
            'walis' => User::where('role', User::ROLE_WALI)->orderBy('name')->get(['id', 'name', 'phone', 'email']),
            'ustadzs' => User::where('role', User::ROLE_USTADZ)->orderBy('name')->get(['id', 'name', 'phone']),
        ]);
    }

    // ==================== SANTRI ====================

    public function indexSantris(Request $request): JsonResponse
    {
        $query = Santri::with(['kelas', 'kamar', 'wallet', 'walis:id,name,phone']);

        if ($request->boolean('trashed')) {
            $query->onlyTrashed();
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('nama_lengkap', 'like', "%{$search}%")
                    ->orWhere('nis', 'like', "%{$search}%")
                    ->orWhere('card_uid', 'like', "%{$search}%");
            });
        }

        if ($kelasId = $request->query('kelas_id')) {
            $query->where('kelas_id', $kelasId);
        }

        return response()->json([
            'data' => $query->orderBy('nama_lengkap')->get(),
        ]);
    }

    public function storeSantri(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nis' => ['required', 'string', 'max:30', 'unique:santris,nis'],
            'nama_lengkap' => ['required', 'string', 'max:255'],
            'jenis_kelamin' => ['required', Rule::in(['L', 'P'])],
            'tanggal_lahir' => ['nullable', 'date'],
            'alamat' => ['nullable', 'string'],
            'kelas_id' => ['nullable', 'exists:kelas,id'],
            'kamar_id' => ['nullable', 'exists:kamars,id'],
            'card_uid' => ['nullable', 'string', 'max:64', 'unique:santris,card_uid'],
            'pin' => ['nullable', 'digits:4'],
            'card_status' => ['nullable', Rule::in(['active', 'blocked_parent', 'lost'])],
            'limit_harian' => ['nullable', 'numeric', 'min:0'],
            'saldo_awal' => ['nullable', 'numeric', 'min:0'],
            'wali_ids' => ['nullable', 'array'],
            'wali_ids.*' => ['integer', 'exists:users,id'],
        ]);

        $santri = DB::transaction(function () use ($validated, $request) {
            $santri = Santri::create([
                'nis' => $validated['nis'],
                'nama_lengkap' => $validated['nama_lengkap'],
                'jenis_kelamin' => $validated['jenis_kelamin'],
                'tanggal_lahir' => $validated['tanggal_lahir'] ?? null,
                'alamat' => $validated['alamat'] ?? null,
                'kelas_id' => $validated['kelas_id'] ?? null,
                'kamar_id' => $validated['kamar_id'] ?? null,
                'card_uid' => $validated['card_uid'] ?: null,
                'pin_hash' => Hash::make($validated['pin'] ?? '1234'),
                'card_status' => $validated['card_status'] ?? 'active',
            ]);

            if (! empty($validated['wali_ids'])) {
                $syncData = [];
                foreach ($validated['wali_ids'] as $index => $waliId) {
                    $syncData[$waliId] = [
                        'hubungan' => 'Orang Tua',
                        'is_primary' => $index === 0,
                    ];
                }
                $santri->walis()->sync($syncData);
            }

            $saldoAwal = (float) ($validated['saldo_awal'] ?? 0);
            $wallet = Wallet::create([
                'santri_id' => $santri->id,
                'saldo' => $saldoAwal,
                'limit_harian' => (float) ($validated['limit_harian'] ?? 15000),
            ]);

            if ($saldoAwal > 0) {
                WalletLedger::create([
                    'wallet_id' => $wallet->id,
                    'direction' => 'credit',
                    'category' => 'initial_balance',
                    'nominal' => $saldoAwal,
                    'saldo_sebelum' => 0,
                    'saldo_sesudah' => $saldoAwal,
                    'created_by' => $request->user()->id,
                    'keterangan' => 'Saldo awal pembukaan dompet santri',
                ]);
            }

            return $santri->load(['kelas', 'kamar', 'wallet', 'walis:id,name,phone']);
        });

        return response()->json([
            'message' => 'Data santri berhasil ditambahkan.',
            'data' => $santri,
        ], 201);
    }

    public function updateSantri(Request $request, int $id): JsonResponse
    {
        $santri = Santri::findOrFail($id);

        $validated = $request->validate([
            'nis' => ['required', 'string', 'max:30', Rule::unique('santris', 'nis')->ignore($santri->id)],
            'nama_lengkap' => ['required', 'string', 'max:255'],
            'jenis_kelamin' => ['required', Rule::in(['L', 'P'])],
            'tanggal_lahir' => ['nullable', 'date'],
            'alamat' => ['nullable', 'string'],
            'kelas_id' => ['nullable', 'exists:kelas,id'],
            'kamar_id' => ['nullable', 'exists:kamars,id'],
            'card_uid' => ['nullable', 'string', 'max:64', Rule::unique('santris', 'card_uid')->ignore($santri->id)],
            'pin' => ['nullable', 'digits:4'],
            'card_status' => ['nullable', Rule::in(['active', 'blocked_parent', 'lost'])],
            'limit_harian' => ['nullable', 'numeric', 'min:0'],
            'wali_ids' => ['nullable', 'array'],
            'wali_ids.*' => ['integer', 'exists:users,id'],
        ]);

        DB::transaction(function () use ($santri, $validated) {
            $updatePayload = [
                'nis' => $validated['nis'],
                'nama_lengkap' => $validated['nama_lengkap'],
                'jenis_kelamin' => $validated['jenis_kelamin'],
                'tanggal_lahir' => $validated['tanggal_lahir'] ?? null,
                'alamat' => $validated['alamat'] ?? null,
                'kelas_id' => $validated['kelas_id'] ?? null,
                'kamar_id' => $validated['kamar_id'] ?? null,
                'card_uid' => $validated['card_uid'] ?: null,
                'card_status' => $validated['card_status'] ?? $santri->card_status,
            ];

            if (! empty($validated['pin'])) {
                $updatePayload['pin_hash'] = Hash::make($validated['pin']);
                $updatePayload['pin_failed_attempts'] = 0;
            }

            $santri->update($updatePayload);

            if (array_key_exists('wali_ids', $validated)) {
                $syncData = [];
                foreach ($validated['wali_ids'] ?? [] as $index => $waliId) {
                    $syncData[$waliId] = [
                        'hubungan' => 'Orang Tua',
                        'is_primary' => $index === 0,
                    ];
                }
                $santri->walis()->sync($syncData);
            }

            if (isset($validated['limit_harian'])) {
                Wallet::firstOrCreate(
                    ['santri_id' => $santri->id],
                    ['saldo' => 0, 'limit_harian' => 15000]
                )->update([
                    'limit_harian' => (float) $validated['limit_harian'],
                ]);
            }
        });

        return response()->json([
            'message' => 'Data santri berhasil diperbarui.',
            'data' => $santri->fresh(['kelas', 'kamar', 'wallet', 'walis:id,name,phone']),
        ]);
    }

    public function destroySantri(int $id): JsonResponse
    {
        $santri = Santri::findOrFail($id);
        $santri->delete();

        return response()->json([
            'message' => 'Data santri diarsipkan (Soft Delete). Riwayat transaksi tetap utuh.',
        ]);
    }

    public function restoreSantri(int $id): JsonResponse
    {
        $santri = Santri::onlyTrashed()->findOrFail($id);
        $santri->restore();

        return response()->json([
            'message' => 'Data santri berhasil dipulihkan.',
        ]);
    }

    // ==================== KELAS ====================

    public function indexKelas(Request $request): JsonResponse
    {
        $query = Kelas::with('waliKelas:id,name')->withCount('santris');
        if ($request->boolean('trashed')) {
            $query->onlyTrashed();
        }

        return response()->json([
            'data' => $query->orderBy('kode')->get(),
        ]);
    }

    public function storeKelas(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'kode' => ['required', 'string', 'max:30', 'unique:kelas,kode'],
            'nama' => ['required', 'string', 'max:255'],
            'tingkat' => ['required', 'string', 'max:30'],
            'program' => ['required', 'string', 'max:50'],
            'nominal_spp' => ['required', 'numeric', 'min:0'],
            'wali_kelas_id' => ['nullable', 'exists:users,id'],
        ]);

        $kelas = Kelas::create($validated);

        return response()->json([
            'message' => 'Data kelas berhasil ditambahkan.',
            'data' => $kelas->load('waliKelas:id,name'),
        ], 201);
    }

    public function updateKelas(Request $request, int $id): JsonResponse
    {
        $kelas = Kelas::findOrFail($id);
        $validated = $request->validate([
            'kode' => ['required', 'string', 'max:30', Rule::unique('kelas', 'kode')->ignore($kelas->id)],
            'nama' => ['required', 'string', 'max:255'],
            'tingkat' => ['required', 'string', 'max:30'],
            'program' => ['required', 'string', 'max:50'],
            'nominal_spp' => ['required', 'numeric', 'min:0'],
            'wali_kelas_id' => ['nullable', 'exists:users,id'],
        ]);

        $kelas->update($validated);

        return response()->json([
            'message' => 'Data kelas berhasil diperbarui.',
            'data' => $kelas->fresh('waliKelas:id,name'),
        ]);
    }

    public function destroyKelas(int $id): JsonResponse
    {
        Kelas::findOrFail($id)->delete();

        return response()->json(['message' => 'Data kelas berhasil dinonaktifkan (Soft Delete).']);
    }

    public function restoreKelas(int $id): JsonResponse
    {
        Kelas::onlyTrashed()->findOrFail($id)->restore();

        return response()->json(['message' => 'Data kelas berhasil dipulihkan.']);
    }

    // ==================== KAMAR ====================

    public function indexKamars(Request $request): JsonResponse
    {
        $query = Kamar::with('musyrif:id,name')->withCount('santris');
        if ($request->boolean('trashed')) {
            $query->onlyTrashed();
        }

        return response()->json([
            'data' => $query->orderBy('nama_asrama')->orderBy('nomor_kamar')->get(),
        ]);
    }

    public function storeKamar(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'kode' => ['required', 'string', 'max:30', 'unique:kamars,kode'],
            'nama_asrama' => ['required', 'string', 'max:255'],
            'nomor_kamar' => ['required', 'string', 'max:30'],
            'gender' => ['required', Rule::in(['L', 'P'])],
            'kapasitas' => ['required', 'integer', 'min:1'],
            'musyrif_id' => ['nullable', 'exists:users,id'],
        ]);

        $kamar = Kamar::create($validated);

        return response()->json([
            'message' => 'Data kamar berhasil ditambahkan.',
            'data' => $kamar->load('musyrif:id,name'),
        ], 201);
    }

    public function updateKamar(Request $request, int $id): JsonResponse
    {
        $kamar = Kamar::findOrFail($id);
        $validated = $request->validate([
            'kode' => ['required', 'string', 'max:30', Rule::unique('kamars', 'kode')->ignore($kamar->id)],
            'nama_asrama' => ['required', 'string', 'max:255'],
            'nomor_kamar' => ['required', 'string', 'max:30'],
            'gender' => ['required', Rule::in(['L', 'P'])],
            'kapasitas' => ['required', 'integer', 'min:1'],
            'musyrif_id' => ['nullable', 'exists:users,id'],
        ]);

        $kamar->update($validated);

        return response()->json([
            'message' => 'Data kamar berhasil diperbarui.',
            'data' => $kamar->fresh('musyrif:id,name'),
        ]);
    }

    public function destroyKamar(int $id): JsonResponse
    {
        Kamar::findOrFail($id)->delete();

        return response()->json(['message' => 'Data kamar dinonaktifkan (Soft Delete).']);
    }

    public function restoreKamar(int $id): JsonResponse
    {
        Kamar::onlyTrashed()->findOrFail($id)->restore();

        return response()->json(['message' => 'Data kamar berhasil dipulihkan.']);
    }

    // ==================== USERS ====================

    public function indexUsers(Request $request): JsonResponse
    {
        $query = User::with('kantinTenant:id,nama_tenant')->withCount('santris');

        if ($request->boolean('trashed')) {
            $query->onlyTrashed();
        }

        if ($role = $request->query('role')) {
            $query->where('role', $role);
        }

        return response()->json([
            'data' => $query->orderBy('name')->get(),
        ]);
    }

    public function storeUser(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:30', 'unique:users,phone'],
            'email' => ['nullable', 'email', 'max:255', 'unique:users,email'],
            'role' => ['required', Rule::in([
                User::ROLE_SUPER_ADMIN,
                User::ROLE_USTADZ,
                User::ROLE_KASIR,
                User::ROLE_WALI,
            ])],
            'password' => ['required', 'string', 'min:6'],
            'kantin_tenant_id' => ['nullable', 'exists:kantin_tenants,id'],
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'phone' => $validated['phone'],
            'email' => $validated['email'] ?: null,
            'role' => $validated['role'],
            'password' => Hash::make($validated['password']),
            'kantin_tenant_id' => $validated['role'] === User::ROLE_KASIR ? ($validated['kantin_tenant_id'] ?? null) : null,
        ]);

        return response()->json([
            'message' => 'Akun pengguna berhasil dibuat.',
            'data' => $user->load('kantinTenant:id,nama_tenant'),
        ], 201);
    }

    public function updateUser(Request $request, int $id): JsonResponse
    {
        $user = User::findOrFail($id);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:30', Rule::unique('users', 'phone')->ignore($user->id)],
            'email' => ['nullable', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'role' => ['required', Rule::in([
                User::ROLE_SUPER_ADMIN,
                User::ROLE_USTADZ,
                User::ROLE_KASIR,
                User::ROLE_WALI,
            ])],
            'password' => ['nullable', 'string', 'min:6'],
            'kantin_tenant_id' => ['nullable', 'exists:kantin_tenants,id'],
        ]);

        $payload = [
            'name' => $validated['name'],
            'phone' => $validated['phone'],
            'email' => $validated['email'] ?: null,
            'role' => $validated['role'],
            'kantin_tenant_id' => $validated['role'] === User::ROLE_KASIR ? ($validated['kantin_tenant_id'] ?? null) : null,
        ];

        if (! empty($validated['password'])) {
            $payload['password'] = Hash::make($validated['password']);
        }

        $user->update($payload);

        return response()->json([
            'message' => 'Akun pengguna berhasil diperbarui.',
            'data' => $user->fresh('kantinTenant:id,nama_tenant'),
        ]);
    }

    public function destroyUser(Request $request, int $id): JsonResponse
    {
        if ($request->user()->id === $id) {
            return response()->json([
                'message' => 'Tidak dapat menonaktifkan akun Anda sendiri yang sedang aktif.',
            ], 422);
        }

        $user = User::findOrFail($id);
        $user->tokens()->delete();
        $user->delete();

        return response()->json(['message' => 'Akun pengguna dinonaktifkan (Soft Delete).']);
    }

    public function restoreUser(int $id): JsonResponse
    {
        User::onlyTrashed()->findOrFail($id)->restore();

        return response()->json(['message' => 'Akun pengguna berhasil dipulihkan.']);
    }

    // ==================== KANTIN TENANTS ====================

    public function indexKantinTenants(Request $request): JsonResponse
    {
        $query = KantinTenant::query();
        if ($request->boolean('trashed')) {
            $query->onlyTrashed();
        }

        return response()->json([
            'data' => $query->orderBy('kode')->get(),
        ]);
    }

    public function storeKantinTenant(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'kode' => ['required', 'string', 'max:30', 'unique:kantin_tenants,kode'],
            'nama_tenant' => ['required', 'string', 'max:255'],
            'jenis' => ['required', Rule::in(['kantin', 'koperasi'])],
            'pemilik' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::in(['active', 'inactive'])],
        ]);

        $tenant = KantinTenant::create($validated);

        return response()->json([
            'message' => 'Unit kantin/koperasi berhasil ditambahkan.',
            'data' => $tenant,
        ], 201);
    }

    public function updateKantinTenant(Request $request, int $id): JsonResponse
    {
        $tenant = KantinTenant::findOrFail($id);
        $validated = $request->validate([
            'kode' => ['required', 'string', 'max:30', Rule::unique('kantin_tenants', 'kode')->ignore($tenant->id)],
            'nama_tenant' => ['required', 'string', 'max:255'],
            'jenis' => ['required', Rule::in(['kantin', 'koperasi'])],
            'pemilik' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::in(['active', 'inactive'])],
        ]);

        $tenant->update($validated);

        return response()->json([
            'message' => 'Unit kantin/koperasi berhasil diperbarui.',
            'data' => $tenant,
        ]);
    }

    public function destroyKantinTenant(int $id): JsonResponse
    {
        KantinTenant::findOrFail($id)->delete();

        return response()->json(['message' => 'Unit kantin/koperasi dinonaktifkan (Soft Delete).']);
    }

    public function restoreKantinTenant(int $id): JsonResponse
    {
        KantinTenant::onlyTrashed()->findOrFail($id)->restore();

        return response()->json(['message' => 'Unit kantin/koperasi berhasil dipulihkan.']);
    }
}
