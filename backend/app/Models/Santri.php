<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

class Santri extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'nis',
        'nama_lengkap',
        'jenis_kelamin',
        'tanggal_lahir',
        'alamat',
        'kelas_id',
        'kamar_id',
        'card_uid',
        'pin_hash',
        'card_status',
        'pin_failed_attempts',
    ];

    protected $hidden = [
        'pin_hash',
    ];

    protected function casts(): array
    {
        return [
            'tanggal_lahir' => 'date:Y-m-d',
        ];
    }

    public function kelas(): BelongsTo
    {
        return $this->belongsTo(Kelas::class, 'kelas_id');
    }

    public function kamar(): BelongsTo
    {
        return $this->belongsTo(Kamar::class, 'kamar_id');
    }

    public function walis(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'santri_wali', 'santri_id', 'wali_id')
            ->withPivot(['hubungan', 'is_primary'])
            ->withTimestamps();
    }

    public function wallet(): HasOne
    {
        return $this->hasOne(Wallet::class, 'santri_id');
    }

    public function presensis(): HasMany
    {
        return $this->hasMany(Presensi::class, 'santri_id');
    }

    public function catatanSantris(): HasMany
    {
        return $this->hasMany(CatatanSantri::class, 'santri_id');
    }

    public function sppInvoices(): HasMany
    {
        return $this->hasMany(SppInvoice::class, 'santri_id');
    }

    public function posTransactions(): HasMany
    {
        return $this->hasMany(PosTransaction::class, 'santri_id');
    }
}
