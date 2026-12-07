<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/** Empresa recomendada por un comprador o fabricante (Recomienda y gana). */
class Referido extends Model
{
    use BorradoLogicoEnCascada;

    public const INVITADO = 'Invitado';
    public const REGISTRADO = 'Registrado';
    public const EN_EVALUACION = 'En evaluación';
    public const CALIFICADO = 'Calificado';
    public const RECHAZADO = 'Rechazado';
    public const ESTADOS = [self::INVITADO, self::REGISTRADO, self::EN_EVALUACION, self::CALIFICADO, self::RECHAZADO];

    /** Avance que registra JCB: estado => [estados siguientes]. */
    public const TRANSICIONES = [
        self::INVITADO => [self::REGISTRADO, self::RECHAZADO],
        self::REGISTRADO => [self::EN_EVALUACION, self::RECHAZADO],
        self::EN_EVALUACION => [self::CALIFICADO, self::RECHAZADO],
    ];

    protected $table = 'referidos';

    protected $fillable = ['referente_type', 'referente_id', 'nombre', 'tipo', 'contacto', 'empresa_type', 'empresa_id', 'estado', 'puntos', 'calificado_at'];

    protected function casts(): array
    {
        return ['puntos' => 'integer', 'calificado_at' => 'datetime'];
    }

    public function referente(): MorphTo
    {
        return $this->morphTo();
    }

    public function empresa(): MorphTo
    {
        return $this->morphTo();
    }

    public function motivoNoBorrable(): ?string
    {
        return $this->estado === self::CALIFICADO ? 'Un referido calificado ya entregó puntos.' : null;
    }
}
