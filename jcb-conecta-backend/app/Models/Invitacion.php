<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Invitacion extends Model
{
    protected $table = 'invitaciones';

    protected $fillable = ['fabricante_id', 'correo', 'token_hash', 'vence_at', 'usada_at', 'created_by'];

    protected function casts(): array
    {
        return ['vence_at' => 'datetime', 'usada_at' => 'datetime'];
    }

    public function fabricante(): BelongsTo
    {
        return $this->belongsTo(Fabricante::class);
    }

    public static function buscarVigente(string $token): ?self
    {
        return static::where('token_hash', hash('sha256', $token))->whereNull('usada_at')
            ->where('vence_at', '>', now())->with('fabricante')->first();
    }
}
