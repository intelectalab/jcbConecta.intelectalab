<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Puntaje de un criterio de evaluación del fabricante. Se borra en cascada con el fabricante (regla 3, E21). */
class FabricanteEvaluacion extends Model
{
    use BorradoLogicoEnCascada;

    protected $table = 'fabricante_evaluaciones';

    protected $fillable = ['fabricante_id', 'criterio_id', 'puntaje', 'evaluado_por'];

    protected function casts(): array
    {
        return ['puntaje' => 'integer'];
    }

    public function criterio(): BelongsTo
    {
        return $this->belongsTo(EvaluacionCriterio::class);
    }
}
