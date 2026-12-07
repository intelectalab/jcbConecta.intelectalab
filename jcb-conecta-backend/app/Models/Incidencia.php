<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;

class Incidencia extends Model
{
    use BorradoLogicoEnCascada;

    public const ABIERTA = 'Abierta';
    public const RESUELTA = 'Resuelta';

    /** Horas que tiene el comprador para reportar después de la entrega (términos TRADE PROTECT, P-29). */

    protected $table = 'incidencias';

    protected $fillable = ['orden_id', 'descripcion', 'reportada_por', 'user_id', 'estado', 'respuesta_fabricante', 'resolucion', 'resuelta_por', 'resuelta_at'];

    protected function casts(): array
    {
        return ['resuelta_at' => 'datetime'];
    }
}
