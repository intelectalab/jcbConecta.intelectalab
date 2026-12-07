<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\AlmacenMovimiento;
use App\Models\Orden;
use App\Models\Ubicacion;
use App\Services\AlmacenService;
use App\Services\IndicadoresService;
use App\Services\OrdenService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Almacén (JCB): saldo por orden, movimientos, ingreso y salida a despacho. */
class AlmacenController extends Controller
{
    public function __construct(private readonly OrdenService $ordenes, private readonly AlmacenService $almacen) {}

    public function index(Request $request, IndicadoresService $indicadores): JsonResponse
    {
        $lista = $this->ordenes->visiblesPara($request->user())->with(['movimientos.ubicacion', 'recepcion', 'envio'])
            ->where(fn ($q) => $q->has('recepcion')->orHas('movimientos'))->latest('id')->get();

        return response()->json([
            'indicadores' => $indicadores->almacen($lista),
            'ubicaciones' => Ubicacion::where('activa', true)->where('es_despacho', false)->orderBy('orden')->get(['id', 'codigo']),
            'ordenes' => $lista->map(fn (Orden $o) => [
                'id' => $o->id, 'codigo' => $o->codigo, 'producto' => $o->producto->nombre, 'cantidad' => $o->cantidad,
                'ubicacion' => $this->almacen->ubicacionActual($o),
                'ingresado' => (int) $o->movimientos->where('tipo', AlmacenMovimiento::INGRESO)->sum('cantidad'),
                'despachado' => (int) $o->movimientos->where('tipo', AlmacenMovimiento::SALIDA)->sum('cantidad'),
                'saldo' => $o->saldoAlmacen(), 'con_envio' => $o->envio !== null,
                'puede_ingresar' => $o->recepcion !== null && $o->hito_actual < 6,
            ])->values(),
            'movimientos' => AlmacenMovimiento::whereIn('orden_id', $lista->pluck('id'))->with(['orden:id,codigo', 'ubicacion:id,codigo'])
                ->latest('id')->limit(50)->get()
                ->map(fn ($m) => ['id' => $m->id, 'codigo' => $m->codigo, 'fecha' => $m->fecha->toDateString(), 'orden' => $m->orden->codigo,
                    'tipo' => $m->tipo, 'ubicacion' => $m->ubicacion->codigo, 'cantidad' => $m->cantidad, 'detalle' => $m->detalle]),
        ]);
    }

    public function ingreso(Request $request): JsonResponse
    {
        $d = $request->validate([
            'orden_id' => ['required', 'integer'], 'cantidad' => ['required', 'integer', 'min:1', 'max:10000000'],
            'ubicacion_id' => ['required', 'integer'], 'detalle' => ['nullable', 'string', 'max:255'],
        ], [], ['orden_id' => 'orden', 'ubicacion_id' => 'ubicación', 'cantidad' => 'unidades']);
        $o = $this->ordenes->propia($request->user(), (int) $d['orden_id']);
        $m = $this->almacen->ingresoAdicional($o, (int) $d['cantidad'], (int) $d['ubicacion_id'], $d['detalle'] ?? null, $request->user());

        return response()->json(['message' => "Ingreso {$m->codigo} registrado."], 201);
    }

    public function salida(Request $request, int $id): JsonResponse
    {
        $o = $this->ordenes->propia($request->user(), $id);
        $d = $request->validate(['cantidad' => ['required', 'integer', 'min:1', 'max:10000000'], 'detalle' => ['nullable', 'string', 'max:255']],
            [], ['cantidad' => 'unidades a despachar']);
        $m = $this->almacen->salida($o, (int) $d['cantidad'], $d['detalle'] ?? null, $request->user());

        return response()->json(['message' => "Salida {$m->codigo} registrada."], 201);
    }
}
