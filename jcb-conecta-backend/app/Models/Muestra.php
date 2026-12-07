<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Muestra extends Model
{
    use BorradoLogicoEnCascada;

    /** Catálogo único de estados (prototipo; "Aprobada/Rechazada" en femenino, P-15). */
    public const SOLICITADA = 'Solicitada';
    public const ENVIADA = 'Enviada';
    public const RECIBIDA = 'Recibida';
    public const APROBADA = 'Aprobada';
    public const RECHAZADA = 'Rechazada';
    public const ESTADOS = [self::SOLICITADA, self::ENVIADA, self::RECIBIDA, self::APROBADA, self::RECHAZADA];

    /** Transición => [estado de origen, parte que la ejecuta, estado destino]. */
    public const ACCIONES = [
        'enviar' => [self::SOLICITADA, 'fabricante', self::ENVIADA],
        'recibir' => [self::ENVIADA, 'comprador', self::RECIBIDA],
        'aprobar' => [self::RECIBIDA, 'comprador', self::APROBADA],
        'rechazar' => [self::RECIBIDA, 'comprador', self::RECHAZADA],
    ];

    protected $table = 'muestras';

    protected $fillable = ['codigo', 'cotizacion_id', 'estado', 'guia', 'enviada_at', 'recibida_at', 'resuelta_at'];

    protected function casts(): array
    {
        return ['enviada_at' => 'datetime', 'recibida_at' => 'datetime', 'resuelta_at' => 'datetime'];
    }

    public function cotizacion(): BelongsTo
    {
        return $this->belongsTo(Cotizacion::class);
    }
}
