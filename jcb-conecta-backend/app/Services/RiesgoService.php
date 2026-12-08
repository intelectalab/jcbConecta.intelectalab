<?php

namespace App\Services;

use App\Models\Orden;

/**
 * Riesgo de una orden (regla única):
 *  Cancelada (P-58) · Entregada (etapa 6) · Reclamo (algún caso en curso, P-57) · Pendiente de anticipo (etapa 0: no es atraso del fabricante, P-22)
 *  · Atrasada N d (más de N días sobre la fecha plan del siguiente hito; N = riesgo_dias_atraso, 3 por defecto) · Riesgo (1 a N días) · En plazo.
 */
class RiesgoService
{
    public function de(Orden $o): array
    {
        if ($o->cancelada_at) {
            return ['tipo' => 'cancelada', 'etiqueta' => 'Cancelada', 'dias' => 0];
        }
        if ($o->hito_actual >= 6) {
            return ['tipo' => 'entregada', 'etiqueta' => 'Entregada', 'dias' => 0];
        }
        if ($o->tieneCasoEnCurso()) {
            return ['tipo' => 'reclamo', 'etiqueta' => 'Reclamo en curso', 'dias' => 0];
        }
        if ($o->hito_actual === 0) {
            return ['tipo' => 'anticipo', 'etiqueta' => 'Pendiente de anticipo', 'dias' => 0];
        }
        $siguiente = $o->hitos->firstWhere('numero', $o->hito_actual + 1);
        $dias = $siguiente ? (int) $siguiente->fecha_plan->diffInDays(today(), false) : 0;

        return match (true) {
            $dias > \App\Support\Reglas::valor('riesgo_dias_atraso') => ['tipo' => 'atrasada', 'etiqueta' => "Atrasada {$dias} d", 'dias' => $dias],
            $dias >= 1 => ['tipo' => 'riesgo', 'etiqueta' => "Riesgo {$dias} d", 'dias' => $dias],
            default => ['tipo' => 'en_plazo', 'etiqueta' => 'En plazo', 'dias' => $dias],
        };
    }

    public function entregaPrometida(Orden $o): ?string
    {
        return $o->hitos->firstWhere('numero', 6)?->fecha_plan?->toDateString();
    }
}
