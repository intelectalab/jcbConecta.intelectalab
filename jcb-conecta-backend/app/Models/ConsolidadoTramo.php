<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Historial del tracking de un consolidado: cada tramo alcanzado, con su fecha y nota. */
class ConsolidadoTramo extends Model
{
    protected $table = 'consolidado_tramos';

    protected $fillable = ['consolidado_id', 'indice', 'nombre', 'fecha', 'nota', 'registrado_por'];

    protected function casts(): array
    {
        return ['fecha' => 'date', 'indice' => 'integer'];
    }

    public function registrador(): BelongsTo
    {
        return $this->belongsTo(User::class, 'registrado_por');
    }
}
