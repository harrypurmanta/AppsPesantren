<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Kamar extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'kode',
        'nama_asrama',
        'nomor_kamar',
        'gender',
        'kapasitas',
        'musyrif_id',
    ];

    public function musyrif(): BelongsTo
    {
        return $this->belongsTo(User::class, 'musyrif_id');
    }

    public function santris(): HasMany
    {
        return $this->hasMany(Santri::class, 'kamar_id');
    }
}
