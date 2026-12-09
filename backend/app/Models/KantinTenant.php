<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class KantinTenant extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'kode',
        'nama_tenant',
        'jenis',
        'pemilik',
        'status',
    ];

    public function kasirs(): HasMany
    {
        return $this->hasMany(User::class, 'kantin_tenant_id');
    }
}
