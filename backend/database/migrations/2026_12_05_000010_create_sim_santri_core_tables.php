<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('kantin_tenants', function (Blueprint $table) {
            $table->id();
            $table->string('kode', 30)->unique();
            $table->string('nama_tenant');
            $table->string('jenis', 30)->default('kantin');
            $table->string('pemilik')->nullable();
            $table->string('status', 20)->default('active');
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->foreign('kantin_tenant_id')
                ->references('id')
                ->on('kantin_tenants')
                ->nullOnDelete();
        });

        Schema::create('kelas', function (Blueprint $table) {
            $table->id();
            $table->string('kode', 30)->unique();
            $table->string('nama');
            $table->string('tingkat', 30)->default('1');
            $table->string('program', 50)->default('Terpadu');
            $table->decimal('nominal_spp', 15, 2)->default(0);
            $table->foreignId('wali_kelas_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('kamars', function (Blueprint $table) {
            $table->id();
            $table->string('kode', 30)->unique();
            $table->string('nama_asrama');
            $table->string('nomor_kamar', 30);
            $table->char('gender', 1)->default('L');
            $table->unsignedInteger('kapasitas')->default(12);
            $table->foreignId('musyrif_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('santris', function (Blueprint $table) {
            $table->id();
            $table->string('nis', 30)->unique();
            $table->string('nama_lengkap');
            $table->char('jenis_kelamin', 1)->default('L');
            $table->date('tanggal_lahir')->nullable();
            $table->text('alamat')->nullable();
            $table->foreignId('kelas_id')->nullable()->constrained('kelas')->nullOnDelete();
            $table->foreignId('kamar_id')->nullable()->constrained('kamars')->nullOnDelete();
            $table->string('card_uid', 64)->nullable()->unique();
            $table->string('pin_hash')->nullable();
            $table->string('card_status', 30)->default('active');
            $table->unsignedTinyInteger('pin_failed_attempts')->default(0);
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('santri_wali', function (Blueprint $table) {
            $table->id();
            $table->foreignId('santri_id')->constrained('santris')->cascadeOnDelete();
            $table->foreignId('wali_id')->constrained('users')->cascadeOnDelete();
            $table->string('hubungan', 30)->default('Wali');
            $table->boolean('is_primary')->default(false);
            $table->timestamps();
            $table->unique(['santri_id', 'wali_id']);
        });

        Schema::create('wallets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('santri_id')->unique()->constrained('santris')->cascadeOnDelete();
            $table->decimal('saldo', 15, 2)->default(0);
            $table->decimal('limit_harian', 15, 2)->default(15000);
            $table->timestamps();
        });

        Schema::create('wallet_ledgers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('wallet_id')->constrained('wallets')->cascadeOnDelete();
            $table->string('direction', 10); // credit | debit
            $table->string('category', 40);
            $table->decimal('nominal', 15, 2);
            $table->decimal('saldo_sebelum', 15, 2);
            $table->decimal('saldo_sesudah', 15, 2);
            $table->string('reference_type', 60)->nullable();
            $table->unsignedBigInteger('reference_id')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('keterangan')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('wallet_ledgers');
        Schema::dropIfExists('wallets');
        Schema::dropIfExists('santri_wali');
        Schema::dropIfExists('santris');
        Schema::dropIfExists('kamars');
        Schema::dropIfExists('kelas');
        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['kantin_tenant_id']);
        });
        Schema::dropIfExists('kantin_tenants');
    }
};
