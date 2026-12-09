<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CatatanSantri;
use App\Models\Jadwal;
use App\Models\Kelas;
use App\Models\Presensi;
use App\Models\Santri;
use App\Models\User;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AcademicController extends Controller
{
    private const HARI_LIST = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Ahad'];

    public function indexJadwals(Request $request): JsonResponse
    {
        $query = Jadwal::with(['kelas:id,kode,nama,program', 'ustadz:id,name']);

        if ($request->boolean('trashed')) {
            $query->onlyTrashed();
        }

        if ($kelasId = $request->query('kelas_id')) {
            $query->where('kelas_id', $kelasId);
        }

        if ($hari = $request->query('hari')) {
            $query->where('hari', $hari);
        }

        if ($kategori = $request->query('kategori')) {
            $query->where('kategori', $kategori);
        }

        if ($request->user()->role === User::ROLE_USTADZ && $request->boolean('mine')) {
            $query->where('ustadz_id', $request->user()->id);
        }

        return response()->json([
            'data' => $query->orderBy('kelas_id')->orderBy('jam_mulai')->get(),
            'kelas_options' => Kelas::orderBy('nama')->get(['id', 'kode', 'nama', 'program']),
            'ustadz_options' => User::where('role', User::ROLE_USTADZ)->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function storeJadwal(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'kelas_id' => ['required', 'exists:kelas,id'],
            'ustadz_id' => ['nullable', 'exists:users,id'],
            'kategori' => ['required', Rule::in(['Kitab', 'Tahfidz', 'Formal'])],
            'mata_pelajaran' => ['required', 'string', 'max:255'],
            'hari' => ['required', Rule::in(self::HARI_LIST)],
            'jam_mulai' => ['required', 'string', 'max:10'],
            'jam_selesai' => ['required', 'string', 'max:10'],
            'ruangan' => ['nullable', 'string', 'max:60'],
        ]);

        if ($request->user()->role === User::ROLE_USTADZ && empty($validated['ustadz_id'])) {
            $validated['ustadz_id'] = $request->user()->id;
        }

        $jadwal = Jadwal::create($validated);

        return response()->json([
            'message' => 'Jadwal kegiatan berhasil disimpan.',
            'data' => $jadwal->load(['kelas:id,kode,nama,program', 'ustadz:id,name']),
        ], 201);
    }

    public function updateJadwal(Request $request, int $id): JsonResponse
    {
        $jadwal = Jadwal::findOrFail($id);

        $validated = $request->validate([
            'kelas_id' => ['required', 'exists:kelas,id'],
            'ustadz_id' => ['nullable', 'exists:users,id'],
            'kategori' => ['required', Rule::in(['Kitab', 'Tahfidz', 'Formal'])],
            'mata_pelajaran' => ['required', 'string', 'max:255'],
            'hari' => ['required', Rule::in(self::HARI_LIST)],
            'jam_mulai' => ['required', 'string', 'max:10'],
            'jam_selesai' => ['required', 'string', 'max:10'],
            'ruangan' => ['nullable', 'string', 'max:60'],
        ]);

        $jadwal->update($validated);

        return response()->json([
            'message' => 'Jadwal kegiatan berhasil diperbarui.',
            'data' => $jadwal->fresh(['kelas:id,kode,nama,program', 'ustadz:id,name']),
        ]);
    }

    public function destroyJadwal(int $id): JsonResponse
    {
        Jadwal::findOrFail($id)->delete();

        return response()->json([
            'message' => 'Jadwal kegiatan dinonaktifkan (Soft Delete).',
        ]);
    }

    public function restoreJadwal(int $id): JsonResponse
    {
        Jadwal::onlyTrashed()->findOrFail($id)->restore();

        return response()->json([
            'message' => 'Jadwal kegiatan berhasil dipulihkan.',
        ]);
    }

    public function getPresensiSession(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'jadwal_id' => ['required', 'exists:jadwals,id'],
            'tanggal' => ['nullable', 'date'],
        ]);

        $tanggal = $validated['tanggal'] ?? now()->toDateString();
        $jadwal = Jadwal::with(['kelas', 'ustadz:id,name'])->findOrFail($validated['jadwal_id']);

        $santris = Santri::where('kelas_id', $jadwal->kelas_id)
            ->orderBy('nama_lengkap')
            ->get(['id', 'nis', 'nama_lengkap', 'jenis_kelamin']);

        $existing = Presensi::where('jadwal_id', $jadwal->id)
            ->whereDate('tanggal', $tanggal)
            ->get()
            ->keyBy('santri_id');

        $rows = $santris->map(function (Santri $s) use ($existing) {
            $rec = $existing->get($s->id);

            return [
                'santri_id' => $s->id,
                'nis' => $s->nis,
                'nama_lengkap' => $s->nama_lengkap,
                'jenis_kelamin' => $s->jenis_kelamin,
                'status' => $rec?->status ?? 'hadir',
                'catatan' => $rec?->catatan ?? '',
                'already_saved' => (bool) $rec,
            ];
        });

        return response()->json([
            'jadwal' => $jadwal,
            'tanggal' => $tanggal,
            'already_recorded' => $existing->isNotEmpty(),
            'rows' => $rows,
        ]);
    }

    public function submitPresensiSession(Request $request, NotificationService $notifier): JsonResponse
    {
        $validated = $request->validate([
            'jadwal_id' => ['required', 'exists:jadwals,id'],
            'tanggal' => ['required', 'date'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.santri_id' => ['required', 'exists:santris,id'],
            'items.*.status' => ['required', Rule::in(['hadir', 'sakit', 'izin', 'alfa'])],
            'items.*.catatan' => ['nullable', 'string', 'max:255'],
        ]);

        $jadwal = Jadwal::findOrFail($validated['jadwal_id']);
        $userId = $request->user()->id;

        DB::transaction(function () use ($validated, $jadwal, $userId, $notifier) {
            foreach ($validated['items'] as $item) {
                Presensi::updateOrCreate(
                    [
                        'jadwal_id' => $jadwal->id,
                        'santri_id' => $item['santri_id'],
                        'tanggal' => $validated['tanggal'],
                    ],
                    [
                        'status' => $item['status'],
                        'catatan' => $item['catatan'] ?? null,
                        'recorded_by' => $userId,
                    ]
                );

                if (in_array($item['status'], ['sakit', 'alfa'], true)) {
                    $santri = Santri::with('walis')->find($item['santri_id']);
                    if ($santri) {
                        $statusLabel = strtoupper($item['status']);
                        $ket = ! empty($item['catatan']) ? " Catatan: {$item['catatan']}." : '';
                        $notifier->notifyWalisOfSantri(
                            $santri,
                            'attendance_alert',
                            "Info Kehadiran Santri ({$statusLabel})",
                            "Pada sesi {$jadwal->mata_pelajaran} ({$validated['tanggal']}), status kehadiran ananda {$santri->nama_lengkap} tercatat: {$statusLabel}.{$ket}"
                        );
                    }
                }
            }
        });

        return response()->json([
            'message' => 'Presensi sesi kegiatan berhasil disimpan dan dikirim ke dasbor Wali Santri.',
        ]);
    }

    public function indexCatatanSantri(Request $request): JsonResponse
    {
        $query = CatatanSantri::with(['santri:id,nis,nama_lengkap,kelas_id', 'santri.kelas:id,nama', 'ustadz:id,name']);

        if ($santriId = $request->query('santri_id')) {
            $query->where('santri_id', $santriId);
        }

        return response()->json([
            'data' => $query->latest('tanggal')->latest('id')->limit(50)->get(),
            'santri_options' => Santri::with('kelas:id,nama')->orderBy('nama_lengkap')->get(['id', 'nis', 'nama_lengkap', 'kelas_id']),
        ]);
    }

    public function storeCatatanSantri(Request $request, NotificationService $notifier): JsonResponse
    {
        $validated = $request->validate([
            'santri_id' => ['required', 'exists:santris,id'],
            'kategori' => ['required', Rule::in(['Tahfidz', 'Akademik', 'Adab', 'Kesehatan'])],
            'judul' => ['required', 'string', 'max:255'],
            'progres_hafalan' => ['nullable', 'string', 'max:255'],
            'isi_catatan' => ['required', 'string'],
            'tanggal' => ['nullable', 'date'],
        ]);

        $catatan = CatatanSantri::create([
            'santri_id' => $validated['santri_id'],
            'ustadz_id' => $request->user()->id,
            'kategori' => $validated['kategori'],
            'judul' => $validated['judul'],
            'progres_hafalan' => $validated['progres_hafalan'] ?? null,
            'isi_catatan' => $validated['isi_catatan'],
            'tanggal' => $validated['tanggal'] ?? now()->toDateString(),
        ]);

        $santri = Santri::with('walis')->find($validated['santri_id']);
        if ($santri) {
            $notifier->notifyWalisOfSantri(
                $santri,
                'academic_note',
                "Catatan Perkembangan Santri ({$validated['kategori']})",
                "Ustadz {$request->user()->name} mengirim catatan untuk {$santri->nama_lengkap}: \"{$validated['judul']}\" — {$validated['isi_catatan']}"
            );
        }

        return response()->json([
            'message' => 'Catatan perkembangan santri berhasil dikirim ke Wali Santri.',
            'data' => $catatan->load(['santri:id,nis,nama_lengkap', 'ustadz:id,name']),
        ], 201);
    }

    public function destroyCatatanSantri(Request $request, int $id): JsonResponse
    {
        $catatan = CatatanSantri::findOrFail($id);
        if ($request->user()->role === User::ROLE_USTADZ && $catatan->ustadz_id !== $request->user()->id) {
            return response()->json(['message' => 'Anda hanya dapat menghapus catatan yang Anda tulis sendiri.'], 403);
        }
        $catatan->delete();

        return response()->json(['message' => 'Catatan berhasil dihapus.']);
    }
}
