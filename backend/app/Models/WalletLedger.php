<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WalletLedger extends Model
{
    protected $fillable = [
        'wallet_id',
        'direction',
        'category',
        'nominal',
        'saldo_sebelum',
        'saldo_sesudah',
        'reference_type',
        'reference_id',
        'created_by',
        'keterangan',
    ];

    protected function casts(): array
    {
        return [
            'nominal' => 'float',
            'saldo_sebelum' => 'float',
            'saldo_sesudah' => 'float',
        ];
    }

    public function wallet(): BelongsTo
    {
        return $this->belongsTo(Wallet::class, 'wallet_id');
    }
}
