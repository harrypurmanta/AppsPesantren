<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('jadwals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('kelas_id')->constrained('kelas')->cascadeOnDelete();
            $table->foreignId('ustadz_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('kategori', 30)->default('Kitab'); // Kitab | Tahfidz | Formal
            $table->string('mata_pelajaran');
            $table->string('hari', 20); // Senin..Ahad
            $table->string('jam_mulai', 10);
            $table->string('jam_selesai', 10);
            $table->string('ruangan', 60)->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('presensis', function (Blueprint $table) {
            $table->id();
            $table->foreignId('jadwal_id')->constrained('jadwals')->cascadeOnDelete();
            $table->foreignId('santri_id')->constrained('santris')->cascadeOnDelete();
            $table->date('tanggal')->index();
            $table->string('status', 20)->default('hadir'); // hadir | sakit | izin | alfa
            $table->string('catatan')->nullable();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['jadwal_id', 'santri_id', 'tanggal']);
        });

        Schema::create('catatan_santris', function (Blueprint $table) {
            $table->id();
            $table->foreignId('santri_id')->constrained('santris')->cascadeOnDelete();
            $table->foreignId('ustadz_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('kategori', 40)->default('Tahfidz'); // Tahfidz | Akademik | Adab | Kesehatan
            $table->string('judul');
            $table->text('isi_catatan');
            $table->string('progres_hafalan')->nullable();
            $table->date('tanggal')->index();
            $table->timestamps();
        });

        Schema::create('spp_invoices', function (Blueprint $table) {
            $table->id();
            $table->string('nomor_tagihan', 50)->unique();
            $table->foreignId('santri_id')->constrained('santris')->cascadeOnDelete();
            $table->foreignId('kelas_id')->nullable()->constrained('kelas')->nullOnDelete();
            $table->unsignedTinyInteger('bulan');
            $table->unsignedSmallInteger('tahun');
            $table->decimal('nominal', 15, 2);
            $table->string('status', 20)->default('unpaid')->index(); // unpaid | paid | waived
            $table->date('jatuh_tempo')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->string('metode_bayar', 40)->nullable();
            $table->string('receipt_number', 50)->nullable()->unique();
            $table->string('keterangan')->nullable();
            $table->timestamps();

            $table->unique(['santri_id', 'bulan', 'tahun']);
        });

        Schema::create('payment_orders', function (Blueprint $table) {
            $table->id();
            $table->string('external_id', 64)->unique();
            $table->foreignId('wali_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('santri_id')->constrained('santris')->cascadeOnDelete();
            $table->string('purpose', 20); // spp | topup
            $table->foreignId('spp_invoice_id')->nullable()->constrained('spp_invoices')->nullOnDelete();
            $table->string('payment_channel', 30)->default('QRIS'); // QRIS | VA_BSI | VA_BRI | VA_MANDIRI
            $table->string('va_or_qr_code', 120);
            $table->decimal('nominal', 15, 2);
            $table->string('status', 20)->default('pending')->index(); // pending | paid | expired | failed
            $table->timestamp('paid_at')->nullable();
            $table->json('webhook_payload')->nullable();
            $table->timestamps();
        });

        Schema::create('pos_transactions', function (Blueprint $table) {
            $table->id();
            $table->string('kode_transaksi', 50)->unique();
            $table->string('idempotency_key', 80)->nullable()->unique();
            $table->foreignId('santri_id')->constrained('santris')->cascadeOnDelete();
            $table->foreignId('kantin_tenant_id')->nullable()->constrained('kantin_tenants')->nullOnDelete();
            $table->foreignId('kasir_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('nama_item');
            $table->decimal('nominal', 15, 2);
            $table->decimal('saldo_sebelum', 15, 2);
            $table->decimal('saldo_sesudah', 15, 2);
            $table->string('status', 20)->default('success');
            $table->timestamps();
        });

        Schema::create('notification_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('wali_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('santri_id')->nullable()->constrained('santris')->nullOnDelete();
            $table->string('channel', 20)->default('whatsapp');
            $table->string('recipient', 80);
            $table->string('kategori', 40);
            $table->string('judul');
            $table->text('pesan');
            $table->string('status', 20)->default('simulated');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notification_logs');
        Schema::dropIfExists('pos_transactions');
        Schema::dropIfExists('payment_orders');
        Schema::dropIfExists('spp_invoices');
        Schema::dropIfExists('catatan_santris');
        Schema::dropIfExists('presensis');
        Schema::dropIfExists('jadwals');
    }
};
