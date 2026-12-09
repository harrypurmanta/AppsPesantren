<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Wallet extends Model
{
    protected $fillable = [
        'santri_id',
        'saldo',
        'limit_harian',
    ];

    protected function casts(): array
    {
        return [
            'saldo' => 'float',
            'limit_harian' => 'float',
        ];
    }

    public function santri(): BelongsTo
    {
        return $this->belongsTo(Santri::class, 'santri_id');
    }

    public function ledgers(): HasMany
    {
        return $this->hasMany(WalletLedger::class, 'wallet_id');
    }
}
