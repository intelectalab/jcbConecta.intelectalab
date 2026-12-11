<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Inspeccion;
use App\Models\Orden;
use App\Models\Recepcion;
use App\Models\Ubicacion;
use App\Services\AlmacenService;
use App\Services\ExpedienteService;
use App\Services\IndicadoresService;
use App\Services\InspeccionService;
use App\Services\OrdenService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Recepción e inspección (JCB): órdenes despachadas, recibidas en el almacén con su inspección (F2-3) y entregadas. */
class RecepcionController extends Controller
{
    public function __construct(
        private readonly OrdenService $ordenes,
        private readonly ExpedienteService $expediente,
        private readonly InspeccionService $inspecciones,
        private readonly AlmacenService $almacen,
    ) {}

    public function index(Request $request, IndicadoresService $indicadores): JsonResponse
    {
        $lista = $this->ordenes->visiblesPara($request->user())
            ->with(['recepcion.inspeccion.puntos', 'recepcion.inspeccion.responsable', 'recepcion.inspeccion.ajuste', 'recepcion.inspeccion.caso', 'cotizacion.variantes'])
            ->where('hito_actual', '>=', 4)->latest('id')->get();

        return response()->json([
            'indicadores' => $indicadores->recepcion($lista),
            'estados' => Recepcion::ESTADOS,
            'ubicaciones' => Ubicacion::where('activa', true)->where('es_despacho', false)->orderBy('orden')->get(['id', 'codigo']),
            'puntos_control' => $this->inspecciones->puntosActivos()->map->only('id', 'nombre', 'descripcion')->values(),
            'responsables' => $this->inspecciones->responsables(),
            'ordenes' => $lista->map(fn (Orden $o) => $this->expediente->fila($o, null) + [
                'logistica' => Orden::LOGISTICA[$o->hito_actual],
                'despacho' => $o->hitos->firstWhere('numero', 4)?->fecha_real?->toDateString(),
                'recepcion' => $o->recepcion?->only('lote', 'fecha', 'bultos', 'peso_kg', 'estado', 'observaciones'),
                'inspeccion' => $this->inspeccion($o->recepcion?->inspeccion),
                'variantes' => $this->almacen->variantesPedidas($o),
                'puede_recibir' => $o->hito_actual === 4,
                'puede_entregar' => $o->hito_actual === 5 && $request->user()->puedeUsarModulo('ordenes'),
            ])->values(),
        ]);
    }

    public function store(Request $request, int $id): JsonResponse
    {
        $o = $this->ordenes->propia($request->user(), $id);
        $d = $request->validate([
            'fecha' => ['required', 'date', 'before_or_equal:today'],
            'bultos' => ['required', 'integer', 'min:1', 'max:100000'],
            'peso_kg' => ['required', 'numeric', 'gt:0', 'max:1000000'],
            'observaciones' => ['nullable', 'string', 'max:1000'],
            'ubicacion_id' => ['required', 'integer'],
            'responsable_id' => ['nullable', 'integer'],
            // Unidades recibidas: por variante (talla y color) o, si la orden no tiene variantes, el total.
            'unidades' => ['nullable', 'required_without:variantes', 'integer', 'min:1', 'max:'.$o->cantidad],
            'variantes' => ['nullable', 'array', 'max:200'],
            'variantes.*.color' => ['nullable', 'string', 'max:40'],
            'variantes.*.talla' => ['nullable', 'string', 'max:20'],
            'variantes.*.cantidad' => ['required', 'integer', 'min:0', 'max:10000000'],
            'puntos' => ['nullable', 'array', 'max:50'],
            'puntos.*.punto_control_id' => ['required', 'integer'],
            'puntos.*.conforme' => ['required', 'boolean'],
            'puntos.*.nota' => ['nullable', 'string', 'max:300'],
        ], ['fecha.before_or_equal' => 'La fecha de recepción no puede ser futura.',
            'unidades.max' => "No se pueden recibir más de las {$o->cantidad} unidades de la orden.",
            'unidades.required_without' => 'Indica las unidades recibidas.'],
            ['peso_kg' => 'peso', 'fecha' => 'fecha de recepción', 'unidades' => 'unidades recibidas', 'ubicacion_id' => 'ubicación']);
        $r = $this->inspecciones->registrar($o, $d, $request->user());

        return response()->json(['message' => "Recepción de {$o->codigo} registrada (lote {$r->lote}, {$r->estado})."], 201);
    }

    private function inspeccion(?Inspeccion $i): ?array
    {
        if (! $i) {
            return null;
        }

        return [
            'estado' => $i->estado, 'esperadas' => $i->unidades_esperadas, 'recibidas' => $i->unidades_recibidas, 'diferencia' => $i->diferencia,
            'responsable' => $i->responsable?->name, 'no_conformes' => $i->noConformes(),
            'puntos' => $i->puntos->map->only('nombre', 'conforme', 'nota')->values(),
            'ajuste' => $i->ajuste ? ['codigo' => $i->ajuste->codigo, 'monto' => (float) $i->ajuste->monto, 'estado' => $i->ajuste->estado] : null,
            'caso' => $i->caso ? ['id' => $i->caso->id, 'codigo' => $i->caso->codigo, 'estado' => $i->caso->estado] : null,
        ];
    }
}
