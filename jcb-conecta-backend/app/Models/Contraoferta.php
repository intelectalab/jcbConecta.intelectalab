<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;

class Contraoferta extends Model
{
    use BorradoLogicoEnCascada;

    public const PENDIENTE = 'Pendiente';
    public const ACEPTADA = 'Aceptada';
    public const RECHAZADA = 'Rechazada';

    protected $table = 'contraofertas';

    protected $fillable = ['cotizacion_id', 'precio', 'precio_incluye_impuesto', 'comentario', 'estado', 'resuelta_at'];

    protected function casts(): array
    {
        return ['precio' => 'decimal:2', 'precio_incluye_impuesto' => 'boolean', 'resuelta_at' => 'datetime'];
    }
}
