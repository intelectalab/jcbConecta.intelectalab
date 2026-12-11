<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Resultado de un punto de control en una inspección. Guarda el nombre del punto tal como estaba al inspeccionar. */
class InspeccionPunto extends Model
{
    protected $table = 'inspeccion_puntos';

    protected $fillable = ['inspeccion_id', 'punto_control_id', 'nombre', 'conforme', 'nota'];

    protected function casts(): array
    {
        return ['conforme' => 'boolean'];
    }
}
