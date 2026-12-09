<?php

namespace Database\Seeders;

use App\Models\CatatanSantri;
use App\Models\Jadwal;
use App\Models\Kamar;
use App\Models\KantinTenant;
use App\Models\Kelas;
use App\Models\NotificationLog;
use App\Models\PosTransaction;
use App\Models\Presensi;
use App\Models\Santri;
use App\Models\SppInvoice;
use App\Models\User;
use App\Models\Wallet;
use App\Models\WalletLedger;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $kantinPutra = KantinTenant::updateOrCreate(
                ['kode' => 'KNT-01'],
                [
                    'nama_tenant' => 'Kantin Putra Al-Barokah',
                    'jenis' => 'kantin',
                    'pemilik' => 'Pak H. Ridwan',
                    'status' => 'active',
                ]
            );

            $koperasi = KantinTenant::updateOrCreate(
                ['kode' => 'KOP-01'],
                [
                    'nama_tenant' => 'Koperasi Santri Mandiri',
                    'jenis' => 'koperasi',
                    'pemilik' => 'Unit Usaha Pesantren',
                    'status' => 'active',
                ]
            );

            $admin = User::updateOrCreate(
                ['phone' => '0811000001'],
                [
                    'name' => 'Ahmad Fauzi (Tata Usaha)',
                    'email' => 'admin@pesantren.id',
                    'password' => Hash::make('password123'),
                    'role' => User::ROLE_SUPER_ADMIN,
                ]
            );

            $ustadz1 = User::updateOrCreate(
                ['phone' => '0811000002'],
                [
                    'name' => 'Ust. Muhammad Ilham, Lc.',
                    'email' => 'ustadz@pesantren.id',
                    'password' => Hash::make('password123'),
                    'role' => User::ROLE_USTADZ,
                ]
            );

            $ustadz2 = User::updateOrCreate(
                ['phone' => '0811000004'],
                [
                    'name' => 'Ustzh. Siti Aisyah, S.Pd.I',
                    'email' => 'aisyah@pesantren.id',
                    'password' => Hash::make('password123'),
                    'role' => User::ROLE_USTADZ,
                ]
            );

            $kasir = User::updateOrCreate(
                ['phone' => '0811000003'],
                [
                    'name' => 'Budi Kasir Kantin',
                    'email' => 'kasir@pesantren.id',
                    'password' => Hash::make('password123'),
                    'role' => User::ROLE_KASIR,
                    'kantin_tenant_id' => $kantinPutra->id,
                ]
            );

            // Wali Santri dengan 2 anak (FR-02)
            $waliMulti = User::updateOrCreate(
                ['phone' => '081234567890'],
                [
                    'name' => 'Bpk. H. Hendro Wibowo',
                    'email' => 'wali@pesantren.id',
                    'password' => Hash::make('password123'),
                    'role' => User::ROLE_WALI,
                ]
            );

            $waliLain = User::updateOrCreate(
                ['phone' => '081398765432'],
                [
                    'name' => 'Ibu Hj. Nurhayati',
                    'email' => 'nurhayati@gmail.com',
                    'password' => Hash::make('password123'),
                    'role' => User::ROLE_WALI,
                ]
            );

            $kelas7A = Kelas::updateOrCreate(
                ['kode' => 'KLS-7A'],
                [
                    'nama' => 'Kelas 7A Tahfidz Putra',
                    'tingkat' => '7',
                    'program' => 'Tahfidz',
                    'nominal_spp' => 550000,
                    'wali_kelas_id' => $ustadz1->id,
                ]
            );

            $kelas8B = Kelas::updateOrCreate(
                ['kode' => 'KLS-8B'],
                [
                    'nama' => 'Kelas 8B Terpadu Putri',
                    'tingkat' => '8',
                    'program' => 'Terpadu',
                    'nominal_spp' => 500000,
                    'wali_kelas_id' => $ustadz2->id,
                ]
            );

            $kamarPutra = Kamar::updateOrCreate(
                ['kode' => 'ASR-PA-101'],
                [
                    'nama_asrama' => 'Asrama Al-Falah',
                    'nomor_kamar' => '101',
                    'gender' => 'L',
                    'kapasitas' => 12,
                    'musyrif_id' => $ustadz1->id,
                ]
            );

            $kamarPutri = Kamar::updateOrCreate(
                ['kode' => 'ASR-PI-201'],
                [
                    'nama_asrama' => 'Asrama Khadijah',
                    'nomor_kamar' => '201',
                    'gender' => 'P',
                    'kapasitas' => 12,
                    'musyrif_id' => $ustadz2->id,
                ]
            );

            $santriData = [
                [
                    'nis' => '2026001',
                    'nama_lengkap' => 'Muhammad Zaki Wibowo',
                    'jenis_kelamin' => 'L',
                    'tanggal_lahir' => '2013-04-12',
                    'alamat' => 'Jl. Melati No. 14, Bandung',
                    'kelas_id' => $kelas7A->id,
                    'kamar_id' => $kamarPutra->id,
                    'card_uid' => 'SNT-100001',
                    'saldo' => 125000,
                    'limit_harian' => 15000,
                    'wali_id' => $waliMulti->id,
                ],
                [
                    'nis' => '2026002',
                    'nama_lengkap' => 'Nabila Zahra Wibowo',
                    'jenis_kelamin' => 'P',
                    'tanggal_lahir' => '2011-09-21',
                    'alamat' => 'Jl. Melati No. 14, Bandung',
                    'kelas_id' => $kelas8B->id,
                    'kamar_id' => $kamarPutri->id,
                    'card_uid' => 'SNT-100002',
                    'saldo' => 180000,
                    'limit_harian' => 20000,
                    'wali_id' => $waliMulti->id,
                ],
                [
                    'nis' => '2026003',
                    'nama_lengkap' => 'Ahmad Farhan Ramadhan',
                    'jenis_kelamin' => 'L',
                    'tanggal_lahir' => '2013-07-05',
                    'alamat' => 'Jl. Sudirman No. 88, Bogor',
                    'kelas_id' => $kelas7A->id,
                    'kamar_id' => $kamarPutra->id,
                    'card_uid' => 'SNT-100003',
                    'saldo' => 75000,
                    'limit_harian' => 15000,
                    'wali_id' => $waliLain->id,
                ],
            ];

            $createdSantris = [];
            foreach ($santriData as $row) {
                $santri = Santri::updateOrCreate(
                    ['nis' => $row['nis']],
                    [
                        'nama_lengkap' => $row['nama_lengkap'],
                        'jenis_kelamin' => $row['jenis_kelamin'],
                        'tanggal_lahir' => $row['tanggal_lahir'],
                        'alamat' => $row['alamat'],
                        'kelas_id' => $row['kelas_id'],
                        'kamar_id' => $row['kamar_id'],
                        'card_uid' => $row['card_uid'],
                        'pin_hash' => Hash::make('1234'),
                        'card_status' => 'active',
                    ]
                );

                $santri->walis()->syncWithoutDetaching([
                    $row['wali_id'] => ['hubungan' => 'Orang Tua', 'is_primary' => true],
                ]);

                $wallet = Wallet::firstOrCreate(
                    ['santri_id' => $santri->id],
                    [
                        'saldo' => $row['saldo'],
                        'limit_harian' => $row['limit_harian'],
                    ]
                );

                if ($wallet->wasRecentlyCreated && $row['saldo'] > 0) {
                    WalletLedger::create([
                        'wallet_id' => $wallet->id,
                        'direction' => 'credit',
                        'category' => 'initial_balance',
                        'nominal' => $row['saldo'],
                        'saldo_sebelum' => 0,
                        'saldo_sesudah' => $row['saldo'],
                        'created_by' => $admin->id,
                        'keterangan' => 'Saldo awal pembukaan dompet santri',
                    ]);
                }

                $createdSantris[$row['nis']] = $santri;
            }

            // Seed Modul B: Jadwal Kegiatan (Kitab, Tahfidz, Formal)
            $hariMap = [
                1 => 'Senin', 2 => 'Selasa', 3 => 'Rabu', 4 => 'Kamis',
                5 => 'Jumat', 6 => 'Sabtu', 7 => 'Ahad',
            ];
            $hariIni = $hariMap[(int) now()->dayOfWeekIso] ?? 'Senin';

            $jTahfidz = Jadwal::firstOrCreate(
                ['kelas_id' => $kelas7A->id, 'mata_pelajaran' => 'Halaqah Tahfidz Juz 29-30', 'hari' => $hariIni],
                [
                    'ustadz_id' => $ustadz1->id,
                    'kategori' => 'Tahfidz',
                    'jam_mulai' => '05:30',
                    'jam_selesai' => '06:45',
                    'ruangan' => 'Masjid Utama Pesantren',
                ]
            );

            $jKitab = Jadwal::firstOrCreate(
                ['kelas_id' => $kelas7A->id, 'mata_pelajaran' => 'Fiqih Safinatun Najah', 'hari' => $hariIni],
                [
                    'ustadz_id' => $ustadz1->id,
                    'kategori' => 'Kitab',
                    'jam_mulai' => '07:30',
                    'jam_selesai' => '09:00',
                    'ruangan' => 'Ruang 7A',
                ]
            );

            Jadwal::firstOrCreate(
                ['kelas_id' => $kelas7A->id, 'mata_pelajaran' => 'Matematika & Sains Terpadu', 'hari' => $hariIni],
                [
                    'ustadz_id' => $ustadz1->id,
                    'kategori' => 'Formal',
                    'jam_mulai' => '09:30',
                    'jam_selesai' => '11:00',
                    'ruangan' => 'Ruang 7A',
                ]
            );

            $jPutri = Jadwal::firstOrCreate(
                ['kelas_id' => $kelas8B->id, 'mata_pelajaran' => 'Tahsin & Setoran Tahfidz Putri', 'hari' => $hariIni],
                [
                    'ustadz_id' => $ustadz2->id,
                    'kategori' => 'Tahfidz',
                    'jam_mulai' => '05:30',
                    'jam_selesai' => '06:45',
                    'ruangan' => 'Aula Khadijah',
                ]
            );

            // Seed Presensi & Catatan Perkembangan Santri
            $zaki = $createdSantris['2026001'];
            $nabila = $createdSantris['2026002'];
            $farhan = $createdSantris['2026003'];

            Presensi::firstOrCreate(
                ['jadwal_id' => $jTahfidz->id, 'santri_id' => $zaki->id, 'tanggal' => now()->toDateString()],
                ['status' => 'hadir', 'catatan' => 'Setoran lancar 1 halaman', 'recorded_by' => $ustadz1->id]
            );
            Presensi::firstOrCreate(
                ['jadwal_id' => $jTahfidz->id, 'santri_id' => $farhan->id, 'tanggal' => now()->toDateString()],
                ['status' => 'hadir', 'catatan' => 'Murojaah baik', 'recorded_by' => $ustadz1->id]
            );
            Presensi::firstOrCreate(
                ['jadwal_id' => $jKitab->id, 'santri_id' => $zaki->id, 'tanggal' => now()->toDateString()],
                ['status' => 'hadir', 'recorded_by' => $ustadz1->id]
            );
            Presensi::firstOrCreate(
                ['jadwal_id' => $jPutri->id, 'santri_id' => $nabila->id, 'tanggal' => now()->toDateString()],
                ['status' => 'hadir', 'catatan' => 'Tajwid sangat baik', 'recorded_by' => $ustadz2->id]
            );

            CatatanSantri::firstOrCreate(
                ['santri_id' => $zaki->id, 'judul' => 'Capaian Setoran Hafalan Pekan Ini'],
                [
                    'ustadz_id' => $ustadz1->id,
                    'kategori' => 'Tahfidz',
                    'progres_hafalan' => 'Juz 29 - Al-Mulk ayat 1-30 (Mutqin)',
                    'isi_catatan' => 'Alhamdulillah ananda Zaki sangat disiplin mengikuti halaqah subuh dan makhraj huruf semakin rapi.',
                    'tanggal' => now()->toDateString(),
                ]
            );

            CatatanSantri::firstOrCreate(
                ['santri_id' => $nabila->id, 'judul' => 'Evaluasi Akademik & Adab Asrama'],
                [
                    'ustadz_id' => $ustadz2->id,
                    'kategori' => 'Adab',
                    'progres_hafalan' => 'Juz 28 - Al-Mujadilah',
                    'isi_catatan' => 'Ananda Nabila aktif membantu teman sekamar dalam murojaah malam serta meraih nilai terbaik ujian Nahwu.',
                    'tanggal' => now()->toDateString(),
                ]
            );

            // Seed Modul C: Tagihan SPP Bulan Ini (Zaki belum lunas agar siap diuji bayar QRIS/VA; Nabila sudah lunas siap unduh PDF)
            $bln = (int) now()->month;
            $thn = (int) now()->year;
            $periode = sprintf('%04d%02d', $thn, $bln);

            SppInvoice::firstOrCreate(
                ['santri_id' => $zaki->id, 'bulan' => $bln, 'tahun' => $thn],
                [
                    'nomor_tagihan' => "SPP-{$periode}-{$zaki->nis}",
                    'kelas_id' => $kelas7A->id,
                    'nominal' => 550000,
                    'status' => 'unpaid',
                    'jatuh_tempo' => now()->setDay(10)->toDateString(),
                ]
            );

            $invNabila = SppInvoice::firstOrCreate(
                ['santri_id' => $nabila->id, 'bulan' => $bln, 'tahun' => $thn],
                [
                    'nomor_tagihan' => "SPP-{$periode}-{$nabila->nis}",
                    'kelas_id' => $kelas8B->id,
                    'nominal' => 500000,
                    'status' => 'paid',
                    'jatuh_tempo' => now()->setDay(10)->toDateString(),
                    'paid_at' => now()->subDays(2),
                    'metode_bayar' => 'QRIS',
                ]
            );
            if (! $invNabila->receipt_number) {
                $invNabila->update([
                    'receipt_number' => sprintf('KWT-%s-%05d', $periode, $invNabila->id),
                ]);
            }

            SppInvoice::firstOrCreate(
                ['santri_id' => $farhan->id, 'bulan' => $bln, 'tahun' => $thn],
                [
                    'nomor_tagihan' => "SPP-{$periode}-{$farhan->nis}",
                    'kelas_id' => $kelas7A->id,
                    'nominal' => 550000,
                    'status' => 'unpaid',
                    'jatuh_tempo' => now()->setDay(10)->toDateString(),
                ]
            );

            // Seed contoh 1 transaksi POS Kantin pada Zaki jika belum ada
            if (PosTransaction::where('santri_id', $zaki->id)->doesntExist()) {
                $walletZaki = Wallet::where('santri_id', $zaki->id)->first();
                if ($walletZaki && $walletZaki->saldo >= 8000) {
                    $sebelum = (float) $walletZaki->saldo;
                    $sesudah = $sebelum - 8000;
                    $walletZaki->update(['saldo' => $sesudah]);

                    $pos = PosTransaction::create([
                        'kode_transaksi' => 'POS-' . now()->format('Ymd') . '-SEED1',
                        'santri_id' => $zaki->id,
                        'kantin_tenant_id' => $kantinPutra->id,
                        'kasir_id' => $kasir->id,
                        'nama_item' => 'Roti Bakar + Susu Hangat',
                        'nominal' => 8000,
                        'saldo_sebelum' => $sebelum,
                        'saldo_sesudah' => $sesudah,
                        'status' => 'success',
                    ]);

                    WalletLedger::create([
                        'wallet_id' => $walletZaki->id,
                        'direction' => 'debit',
                        'category' => 'pos_purchase',
                        'nominal' => 8000,
                        'saldo_sebelum' => $sebelum,
                        'saldo_sesudah' => $sesudah,
                        'reference_type' => 'pos_transaction',
                        'reference_id' => $pos->id,
                        'created_by' => $kasir->id,
                        'keterangan' => 'Kantin Putra Al-Barokah: Roti Bakar + Susu Hangat',
                    ]);

                    NotificationLog::create([
                        'wali_id' => $waliMulti->id,
                        'santri_id' => $zaki->id,
                        'channel' => 'whatsapp',
                        'recipient' => $waliMulti->phone,
                        'kategori' => 'pos_purchase',
                        'judul' => 'Transaksi Belanja Kantin Santri',
                        'pesan' => 'Ananda Muhammad Zaki Wibowo berbelanja "Roti Bakar + Susu Hangat" di Kantin Putra Al-Barokah sebesar Rp 8.000. Sisa saldo: Rp ' . number_format($sesudah, 0, ',', '.') . '.',
                        'status' => 'simulated',
                    ]);
                }
            }
        });
    }
}
