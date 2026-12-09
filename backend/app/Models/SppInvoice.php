<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SppInvoice extends Model
{
    protected $fillable = [
        'nomor_tagihan',
        'santri_id',
        'kelas_id',
        'bulan',
        'tahun',
        'nominal',
        'status',
        'jatuh_tempo',
        'paid_at',
        'metode_bayar',
        'receipt_number',
        'keterangan',
    ];

    protected function casts(): array
    {
        return [
            'nominal' => 'float',
            'jatuh_tempo' => 'date:Y-m-d',
            'paid_at' => 'datetime',
        ];
    }

    public function santri(): BelongsTo
    {
        return $this->belongsTo(Santri::class, 'santri_id')->withTrashed();
    }

    public function kelas(): BelongsTo
    {
        return $this->belongsTo(Kelas::class, 'kelas_id')->withTrashed();
    }

    public function paymentOrders(): HasMany
    {
        return $this->hasMany(PaymentOrder::class, 'spp_invoice_id');
    }
}
