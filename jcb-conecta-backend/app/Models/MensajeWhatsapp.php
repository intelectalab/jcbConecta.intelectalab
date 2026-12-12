<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Mensaje de WhatsApp enviado, simulado (modo prueba) o fallido (F2-6, D-21). */
class MensajeWhatsapp extends Model
{
    public const SIMULADO = 'Simulado';
    public const ENVIADO = 'Enviado';
    public const FALLIDO = 'Fallido';

    protected $table = 'mensajes_whatsapp';

    protected $fillable = ['user_id', 'telefono', 'evento', 'texto', 'estado', 'error', 'id_meta', 'prueba', 'enviado_por'];

    protected function casts(): array
    {
        return ['prueba' => 'boolean'];
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id')->withTrashed();
    }

    public function enviadoPor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'enviado_por')->withTrashed();
    }
}
