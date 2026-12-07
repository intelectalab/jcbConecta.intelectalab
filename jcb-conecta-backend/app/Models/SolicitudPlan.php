<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/** Solicitud de cambio de plan: la pide la empresa y JCB la aplica al registrar el pago (P-10). */
class SolicitudPlan extends Model
{
    public const PENDIENTE = 'Pendiente';
    public const APLICADA = 'Aplicada';
    public const RECHAZADA = 'Rechazada';

    protected $table = 'solicitudes_plan';

    protected $fillable = ['empresa_type', 'empresa_id', 'plan_actual_id', 'plan_id', 'estado', 'referencia_pago', 'nota',
        'solicitado_por', 'resuelto_por', 'resuelto_at'];

    protected function casts(): array
    {
        return ['resuelto_at' => 'datetime'];
    }

    public function empresa(): MorphTo
    {
        return $this->morphTo();
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(Plan::class);
    }

    public function planActual(): BelongsTo
    {
        return $this->belongsTo(Plan::class, 'plan_actual_id');
    }
}
