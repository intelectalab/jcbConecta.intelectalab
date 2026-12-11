<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Inspección de una recepción (P-53, flujo 3.4): unidades recibidas contra las de la orden y resultado por punto de control.
 * Con diferencia o un punto no conforme queda «Con observaciones», propone un ajuste al fabricante y abre un caso.
 */
class Inspeccion extends Model
{
    protected $table = 'inspecciones';

    protected $fillable = ['recepcion_id', 'orden_id', 'unidades_esperadas', 'unidades_recibidas', 'diferencia', 'estado', 'responsable_id',
        'ajuste_fabricante_id', 'caso_id'];

    protected function casts(): array
    {
        return ['unidades_esperadas' => 'integer', 'unidades_recibidas' => 'integer', 'diferencia' => 'integer'];
    }

    public function puntos(): HasMany
    {
        return $this->hasMany(InspeccionPunto::class)->orderBy('id');
    }

    public function responsable(): BelongsTo
    {
        return $this->belongsTo(User::class, 'responsable_id');
    }

    public function ajuste(): BelongsTo
    {
        return $this->belongsTo(AjusteFabricante::class, 'ajuste_fabricante_id');
    }

    public function caso(): BelongsTo
    {
        return $this->belongsTo(Caso::class);
    }

    /** Nombres de los puntos no conformes. */
    public function noConformes(): array
    {
        return $this->puntos->where('conforme', false)->pluck('nombre')->values()->all();
    }
}
