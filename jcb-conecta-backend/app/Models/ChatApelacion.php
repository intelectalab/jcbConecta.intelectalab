<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ChatApelacion extends Model
{
    public const PENDIENTE = 'Pendiente';
    public const ACEPTADA = 'Aceptada';
    public const RECHAZADA = 'Rechazada';

    protected $table = 'chat_apelaciones';

    protected $fillable = ['mensaje_id', 'motivo', 'estado', 'resuelta_por', 'resuelta_at'];

    protected function casts(): array
    {
        return ['resuelta_at' => 'datetime'];
    }

    public function mensaje(): BelongsTo
    {
        return $this->belongsTo(ChatMensaje::class, 'mensaje_id');
    }
}
