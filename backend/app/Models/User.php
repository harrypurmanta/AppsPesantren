<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable, SoftDeletes;

    public const ROLE_SUPER_ADMIN = 'super_admin';
    public const ROLE_USTADZ = 'ustadz';
    public const ROLE_KASIR = 'kasir';
    public const ROLE_WALI = 'wali_santri';

    protected $fillable = [
        'name',
        'phone',
        'email',
        'password',
        'role',
        'kantin_tenant_id',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function kantinTenant(): BelongsTo
    {
        return $this->belongsTo(KantinTenant::class, 'kantin_tenant_id');
    }

    public function santris(): BelongsToMany
    {
        return $this->belongsToMany(Santri::class, 'santri_wali', 'wali_id', 'santri_id')
            ->withPivot(['hubungan', 'is_primary'])
            ->withTimestamps();
    }
}
