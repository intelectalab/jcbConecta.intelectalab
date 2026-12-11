<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Punto de control de la inspección (P-53): costuras, tallas, etiquetas, empaque… Lo configura JCB. */
class PuntoControl extends Model
{
    protected $table = 'puntos_control';

    protected $fillable = ['nombre', 'descripcion', 'activo', 'orden'];

    protected function casts(): array
    {
        return ['activo' => 'boolean', 'orden' => 'integer'];
    }
}
