<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EvaluacionCriterio extends Model
{
    protected $table = 'evaluacion_criterios';

    protected $fillable = ['clave', 'nombre', 'orden'];
}
