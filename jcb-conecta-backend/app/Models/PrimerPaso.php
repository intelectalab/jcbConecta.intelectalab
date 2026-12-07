<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Paso de la guía "Primeros pasos" marcado por el usuario. */
class PrimerPaso extends Model
{
    public $timestamps = false;

    protected $table = 'primeros_pasos';

    protected $fillable = ['user_id', 'paso', 'completado_at'];

    protected function casts(): array
    {
        return ['completado_at' => 'datetime', 'paso' => 'integer'];
    }
}
