<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Fabricante;
use App\Models\Orden;
use App\Services\IndicadoresService;
use App\Services\OrdenService;
use App\Services\RiesgoService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Planificación (JCB: todas las órdenes; fabricante: las suyas y su capacidad).
 * Cronograma por hitos (plan y real), capacidad del mes y próximas entregas.
 */
class PlanificacionController extends Controller
{
    public function index(Request $request, OrdenService $ordenes, IndicadoresService $indicadores, RiesgoService $riesgo): JsonResponse
    {
        $user = $request->user();
        $e = $user->empresa();
        $lista = $ordenes->visiblesPara($user)->vigentes()->with('fabricante.plan:id,nombre,capacidad_mensual')->get();
        $activas = $lista->filter(fn (Orden $o) => $o->hito_actual < 6);

        // Capacidad: del propio fabricante, o de cada fabricante con órdenes activas (JCB).
        $fabricantes = $e instanceof Fabricante ? collect([$e->loadMissing('plan')]) : $activas->pluck('fabricante')->unique('id');
        $capacidad = $fabricantes->map(fn (Fabricante $f) => ['fabricante' => $f->razon_social, 'plan' => $f->plan?->nombre]
            + $indicadores->capacidad($lista->where('fabricante_id', $f->id), $f->plan?->capacidad_mensual))->values();

        return response()->json([
            'parte' => $ordenes->parte($user),
            'etapas' => Orden::ETAPAS,
            'cronograma' => $activas->sortBy(fn ($o) => $o->hitos->firstWhere('numero', 6)?->fecha_plan)->map(fn (Orden $o) => [
                'id' => $o->id, 'codigo' => $o->codigo, 'producto' => $o->producto->nombre, 'producto_id' => $o->producto_id, 'cantidad' => $o->cantidad,
                'comprador' => $e instanceof Fabricante ? null : $o->comprador->razon_social, 'fabricante' => $o->fabricante->razon_social, 'fabricante_id' => $o->fabricante_id,
                'hito' => $o->hito_actual, 'riesgo' => $riesgo->de($o),
                'hitos' => $o->hitos->map(fn ($h) => ['numero' => $h->numero, 'plan' => $h->fecha_plan->toDateString(), 'real' => $h->fecha_real?->toDateString()])->values(),
            ])->values(),
            'capacidad' => $capacidad,
            'entregas' => $activas->map(fn (Orden $o) => ['id' => $o->id, 'codigo' => $o->codigo, 'producto' => $o->producto->nombre, 'producto_id' => $o->producto_id,
                'fecha' => $riesgo->entregaPrometida($o), 'etapa' => $o->etapa(), 'riesgo' => $riesgo->de($o)])
                ->sortBy('fecha')->values(),
        ]);
    }
}
