<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PosTransaction extends Model
{
    protected $fillable = [
        'kode_transaksi',
        'idempotency_key',
        'santri_id',
        'kantin_tenant_id',
        'kasir_id',
        'nama_item',
        'nominal',
        'saldo_sebelum',
        'saldo_sesudah',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'nominal' => 'float',
            'saldo_sebelum' => 'float',
            'saldo_sesudah' => 'float',
        ];
    }

    public function santri(): BelongsTo
    {
        return $this->belongsTo(Santri::class, 'santri_id')->withTrashed();
    }

    public function kantinTenant(): BelongsTo
    {
        return $this->belongsTo(KantinTenant::class, 'kantin_tenant_id')->withTrashed();
    }

    public function kasir(): BelongsTo
    {
        return $this->belongsTo(User::class, 'kasir_id')->withTrashed();
    }
}
