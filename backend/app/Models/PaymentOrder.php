<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PaymentOrder extends Model
{
    protected $fillable = [
        'external_id',
        'wali_id',
        'santri_id',
        'purpose',
        'spp_invoice_id',
        'payment_channel',
        'va_or_qr_code',
        'nominal',
        'status',
        'paid_at',
        'webhook_payload',
    ];

    protected function casts(): array
    {
        return [
            'nominal' => 'float',
            'paid_at' => 'datetime',
            'webhook_payload' => 'array',
        ];
    }

    public function santri(): BelongsTo
    {
        return $this->belongsTo(Santri::class, 'santri_id')->withTrashed();
    }

    public function wali(): BelongsTo
    {
        return $this->belongsTo(User::class, 'wali_id')->withTrashed();
    }

    public function sppInvoice(): BelongsTo
    {
        return $this->belongsTo(SppInvoice::class, 'spp_invoice_id');
    }
}
