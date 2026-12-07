<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Orden;
use App\Models\Recepcion;
use App\Models\Ubicacion;
use App\Services\ExpedienteService;
use App\Services\IndicadoresService;
use App\Services\OrdenService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Recepción y logística (JCB): órdenes despachadas, recibidas en el almacén y entregadas. */
class RecepcionController extends Controller
{
    public function __construct(private readonly OrdenService $ordenes, private readonly ExpedienteService $expediente) {}

    public function index(Request $request, IndicadoresService $indicadores): JsonResponse
    {
        $lista = $this->ordenes->visiblesPara($request->user())->with('recepcion')->where('hito_actual', '>=', 4)->latest('id')->get();

        return response()->json([
            'indicadores' => $indicadores->recepcion($lista),
            'estados' => Recepcion::ESTADOS,
            'ubicaciones' => Ubicacion::where('activa', true)->where('es_despacho', false)->orderBy('orden')->get(['id', 'codigo']),
            'ordenes' => $lista->map(fn (Orden $o) => $this->expediente->fila($o, null) + [
                'logistica' => Orden::LOGISTICA[$o->hito_actual],
                'despacho' => $o->hitos->firstWhere('numero', 4)?->fecha_real?->toDateString(),
                'recepcion' => $o->recepcion?->only('fecha', 'bultos', 'peso_kg', 'estado', 'observaciones'),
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
            'estado' => ['required', Rule::in(Recepcion::ESTADOS)],
            'observaciones' => ['nullable', 'required_if:estado,Con observaciones', 'string', 'max:1000'],
            // La recepción crea el ingreso al almacén (P-18): unidades recibidas y ubicación.
            'unidades' => ['required', 'integer', 'min:1', 'max:'.$o->cantidad],
            'ubicacion_id' => ['required', 'integer'],
        ], ['observaciones.required_if' => 'Describe las observaciones de la recepción.', 'fecha.before_or_equal' => 'La fecha de recepción no puede ser futura.',
            'unidades.max' => "No se pueden recibir más de las {$o->cantidad} unidades de la orden."],
            ['peso_kg' => 'peso', 'fecha' => 'fecha de recepción', 'unidades' => 'unidades recibidas', 'ubicacion_id' => 'ubicación']);
        $this->ordenes->registrarRecepcion($o, $d, $request->user());

        return response()->json(['message' => "Recepción de {$o->codigo} registrada."], 201);
    }
}
