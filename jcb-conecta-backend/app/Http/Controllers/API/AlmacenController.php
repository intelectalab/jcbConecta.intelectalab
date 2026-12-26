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

/** Almacén y Kardex (JCB): saldo por orden y variante, movimientos, ingreso, salida a despacho, ajustes y reversos (F2-3). */
class AlmacenController extends Controller
{
    private const LINEAS = [
        'lineas' => ['nullable', 'array', 'max:200'],
        'lineas.*.color' => ['nullable', 'string', 'max:40'],
        'lineas.*.talla' => ['nullable', 'string', 'max:20'],
        'lineas.*.cantidad' => ['required', 'integer', 'min:0', 'max:10000000'],
    ];

    public function __construct(private readonly OrdenService $ordenes, private readonly AlmacenService $almacen) {}

    public function index(Request $request, IndicadoresService $indicadores): JsonResponse
    {
        $user = $request->user();
        $lista = $this->ordenes->visiblesPara($user)
            ->with(['movimientos.ubicacion', 'movimientos.registrador:id,name', 'movimientos.decisor:id,name', 'movimientos.revierte:id,codigo',
                'recepcion', 'envio', 'cotizacion.variantes', 'ordenCompraNacional', 'producto:id,nombre', 'fabricante:id,razon_social'])
            ->where(fn ($q) => $q->has('recepcion')->orHas('movimientos'))->latest('id')->get();
        $kardex = $this->almacen->kardex($lista, $user);

        return response()->json([
            'indicadores' => $indicadores->almacen($lista) + [
                'variantes_con_saldo' => collect($kardex)->where('saldo', '>', 0)->count(),
                'por_aprobar' => collect($kardex)->sum('por_aprobar'),
                'valor_jcb' => round((float) collect($kardex)->sum('valor'), 2),
            ],
            'ubicaciones' => Ubicacion::where('activa', true)->where('es_despacho', false)->orderBy('orden')->get(['id', 'codigo']),
            'puede_editar' => $user->puede('almacen', 'editar'),
            'puede_aprobar' => $user->puede('almacen', 'aprobar'),
            'ordenes' => $lista->map(fn (Orden $o) => [
                'id' => $o->id, 'codigo' => $o->codigo, 'producto' => $o->producto->nombre, 'producto_id' => $o->producto_id, 'cantidad' => $o->cantidad,
                'lote' => $o->recepcion?->lote,
                'ubicacion' => $this->almacen->ubicacionActual($o),
                'ingresado' => (int) $o->movimientos->where('estado', AlmacenMovimiento::APLICADO)->where('tipo', AlmacenMovimiento::INGRESO)->sum('cantidad'),
                'despachado' => (int) $o->movimientos->where('estado', AlmacenMovimiento::APLICADO)->where('tipo', AlmacenMovimiento::SALIDA)->sum('cantidad'),
                'saldo' => $o->saldoAlmacen(), 'con_envio' => $o->envio !== null,
                'puede_ingresar' => $o->recepcion !== null && $o->hito_actual < 6,
                'variantes' => $this->variantesConSaldo($o),
            ])->values(),
            'kardex' => $kardex,
            'movimientos' => AlmacenMovimiento::whereIn('orden_id', $lista->pluck('id'))->with(['orden:id,codigo', 'ubicacion:id,codigo'])
                ->latest('id')->limit(50)->get()
                ->map(fn (AlmacenMovimiento $m) => ['id' => $m->id, 'codigo' => $m->codigo, 'fecha' => $m->fecha->toDateString(), 'orden' => $m->orden->codigo,
                    'tipo' => $m->tipo, 'estado' => $m->estado, 'variante' => $m->variante(), 'ubicacion' => $m->ubicacion->codigo,
                    'cantidad' => $m->signo * $m->cantidad, 'detalle' => $m->motivo ?: $m->detalle]),
        ]);
    }

    public function ingreso(Request $request): JsonResponse
    {
        $d = $request->validate(self::LINEAS + [
            'orden_id' => ['required', 'integer'], 'cantidad' => ['nullable', 'required_without:lineas', 'integer', 'min:1', 'max:10000000'],
            'ubicacion_id' => ['required', 'integer'], 'detalle' => ['nullable', 'string', 'max:255'],
        ], [], ['orden_id' => 'orden', 'ubicacion_id' => 'ubicación', 'cantidad' => 'unidades']);
        $o = $this->ordenes->propia($request->user(), (int) $d['orden_id']);
        $lineas = $this->almacen->lineas($o, $d['lineas'] ?? null, isset($d['cantidad']) ? (int) $d['cantidad'] : null, 'cantidad');
        $m = $this->almacen->ingresoAdicional($o, $lineas, (int) $d['ubicacion_id'], $d['detalle'] ?? null, $request->user());

        return response()->json(['message' => 'Ingreso '.$m->pluck('codigo')->implode(', ').' registrado.'], 201);
    }

    public function salida(Request $request, int $id): JsonResponse
    {
        $o = $this->ordenes->propia($request->user(), $id);
        $d = $request->validate(self::LINEAS + ['cantidad' => ['nullable', 'required_without:lineas', 'integer', 'min:1', 'max:10000000'],
            'detalle' => ['nullable', 'string', 'max:255']], [], ['cantidad' => 'unidades a despachar']);
        $lineas = $this->almacen->lineas($o, $d['lineas'] ?? null, isset($d['cantidad']) ? (int) $d['cantidad'] : null, 'cantidad');
        $m = $this->almacen->salida($o, $lineas, $d['detalle'] ?? null, $request->user());

        return response()->json(['message' => 'Salida '.$m->pluck('codigo')->implode(', ').' registrada.'], 201);
    }

    /** Ajuste de inventario (+/−) con motivo: espera la aprobación. */
    public function ajuste(Request $request): JsonResponse
    {
        $d = $request->validate([
            'orden_id' => ['required', 'integer'], 'color' => ['nullable', 'string', 'max:40'], 'talla' => ['nullable', 'string', 'max:20'],
            'cantidad' => ['required', 'integer', 'between:-10000000,10000000', 'not_in:0'], 'motivo' => ['required', 'string', 'min:5', 'max:255'],
        ], ['cantidad.not_in' => 'Indica una cantidad distinta de cero: positiva si entra, negativa si sale.'], ['orden_id' => 'orden']);
        $o = $this->ordenes->propia($request->user(), (int) $d['orden_id']);
        $m = $this->almacen->solicitarAjuste($o, $d['color'] ?? null, $d['talla'] ?? null, (int) $d['cantidad'], $d['motivo'], $request->user());

        return response()->json(['message' => "Ajuste {$m->codigo} enviado a aprobación."], 201);
    }

    public function revertir(Request $request, int $movimiento): JsonResponse
    {
        $d = $request->validate(['motivo' => ['required', 'string', 'min:5', 'max:255']]);
        $m = $this->almacen->solicitarReverso($this->movimiento($request, $movimiento), $d['motivo'], $request->user());

        return response()->json(['message' => "Reverso {$m->codigo} enviado a aprobación."], 201);
    }

    public function aprobar(Request $request, int $movimiento): JsonResponse
    {
        $m = $this->movimiento($request, $movimiento);
        $this->almacen->aprobar($m, $request->user());

        return response()->json(['message' => "{$m->codigo} aprobado y aplicado en el Kardex."]);
    }

    public function rechazar(Request $request, int $movimiento): JsonResponse
    {
        $d = $request->validate(['motivo' => ['required', 'string', 'max:300']]);
        $m = $this->movimiento($request, $movimiento);
        $this->almacen->rechazar($m, $d['motivo'], $request->user());

        return response()->json(['message' => "{$m->codigo} rechazado."]);
    }

    /** Variantes pedidas con su saldo actual (para las ventanas de ingreso, salida y ajuste). */
    private function variantesConSaldo(Orden $o): array
    {
        $saldos = $this->almacen->saldosPorVariante($o);

        return array_map(fn ($v) => $v + ['saldo' => $saldos[AlmacenService::claveVariante($v['color'], $v['talla'])] ?? 0,
            'ingresado' => (int) $o->movimientos->where('estado', AlmacenMovimiento::APLICADO)->where('tipo', AlmacenMovimiento::INGRESO)
                ->where('color', $v['color'])->where('talla', $v['talla'])->sum('cantidad')], $this->almacen->variantesPedidas($o));
    }

    private function movimiento(Request $request, int $id): AlmacenMovimiento
    {
        $m = AlmacenMovimiento::with('orden')->findOrFail($id);
        $this->ordenes->propia($request->user(), $m->orden_id);

        return $m;
    }
}
