<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class ChatMensaje extends Model
{
    use BorradoLogicoEnCascada;

    /** Publicado: visible. Pendiente: retenido por el filtro. Aprobado: publicado con datos ocultos. Bloqueado: no se publica. */
    public const PUBLICADO = 'Publicado';
    public const PENDIENTE = 'Pendiente';
    public const APROBADO = 'Aprobado';
    public const BLOQUEADO = 'Bloqueado';

    protected $table = 'chat_mensajes';

    protected $fillable = ['hilo_id', 'emisor', 'user_id', 'texto', 'texto_publicado', 'estado', 'motivo', 'revisado_por', 'revisado_at'];

    protected function casts(): array
    {
        return ['revisado_at' => 'datetime'];
    }

    public function hilo(): BelongsTo
    {
        return $this->belongsTo(ChatHilo::class, 'hilo_id');
    }

    public function apelacion(): HasOne
    {
        return $this->hasOne(ChatApelacion::class, 'mensaje_id');
    }

    public function esVisibleParaContraparte(): bool
    {
        return in_array($this->estado, [self::PUBLICADO, self::APROBADO], true);
    }
}
