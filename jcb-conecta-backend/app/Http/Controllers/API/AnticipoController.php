<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Anticipo;
use App\Models\Comprador;
use App\Models\Orden;
use App\Services\AnticipoService;
use App\Services\DocumentoService;
use App\Services\IndicadoresService;
use App\Services\MediaService;
use App\Support\Descarga;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** ADVANCE CONTROL (JCB) y Mis anticipos (comprador). */
class AnticipoController extends Controller
{
    public function __construct(private readonly AnticipoService $anticipos, private readonly IndicadoresService $indicadores) {}

    public function index(Request $request): JsonResponse
    {
        $c = $request->user()->empresa();
        $esComprador = $c instanceof Comprador;
        $lista = Anticipo::with(['comprador:id,razon_social', 'orden:id,codigo', 'ordenSugerida:id,codigo', 'verificador:id,name', 'confirmador:id,name'])
            ->when($esComprador, fn ($q) => $q->where('comprador_id', $c->id))
            ->latest('id')->get();

        return response()->json([
            'estados' => Anticipo::ESTADOS,
            'indicadores' => $this->indicadores->anticipos($esComprador ? $c->id : null),
            'anticipos' => $lista->map(fn (Anticipo $a) => [
                'id' => $a->id, 'codigo' => $a->codigo, 'comprador' => $a->comprador->razon_social, 'comprador_id' => $a->comprador_id, 'monto' => (float) $a->monto,
                'moneda' => $a->moneda, 'referencia' => $a->referencia, 'fecha_pago' => $a->fecha_pago->toDateString(), 'estado' => $a->estado,
                'orden' => $a->orden?->codigo, 'orden_id' => $a->orden_id, 'orden_sugerida' => $a->ordenSugerida?->codigo, 'orden_sugerida_id' => $a->orden_sugerida_id,
                'comprobante' => $a->comprobante_ruta !== null, 'comprobante_nombre' => $a->comprobante_nombre,
                'acciones' => $esComprador ? (object) [] : (object) $a->accionesDisponibles($request->user()), 'fecha' => $a->created_at,
                'motivo_observacion' => $a->motivo_observacion,
                // Quién revisó el pago lo ve solo JCB.
                'verificado_por' => $esComprador ? null : $a->verificador?->name, 'confirmado_por' => $esComprador ? null : $a->confirmador?->name,
            ]),
            // D-34: pagos del saldo que otra persona debe confirmar.
            'saldos_por_confirmar' => $esComprador ? null : Orden::vigentes()->whereNotNull('saldo_registrado_at')->whereNull('saldo_pagado_at')
                ->with(['comprador:id,razon_social', 'saldoRegistradoPor:id,name'])->orderBy('saldo_registrado_at')->get()
                ->map(fn (Orden $o) => ['id' => $o->id, 'codigo' => $o->codigo, 'comprador' => $o->comprador->razon_social, 'comprador_id' => $o->comprador_id,
                    'monto' => (float) $o->saldo_monto, 'referencia' => $o->saldo_referencia, 'fecha' => $o->saldo_registrado_at,
                    'registrado_por' => $o->saldoRegistradoPor?->name, 'motivo_no_puede' => $o->motivoNoPuedeSaldo('confirmar', $request->user())]),
            // El comprador elige a qué orden corresponde el pago; el monto se sugiere según la condición de pago.
            'ordenes_pendientes' => $esComprador ? Orden::where('comprador_id', $c->id)->vigentes()->where('hito_actual', 0)->whereDoesntHave('anticipo')
                ->whereNotIn('id', Anticipo::whereIn('estado', [Anticipo::PENDIENTE, Anticipo::EN_VERIFICACION, Anticipo::CONFIRMADO])
                    ->whereNotNull('orden_sugerida_id')->select('orden_sugerida_id'))
                ->with('producto:id,nombre')->latest('id')->get()
                ->map(fn (Orden $o) => ['id' => $o->id, 'codigo' => $o->codigo, 'producto' => $o->producto->nombre, 'producto_id' => $o->producto_id,
                    'total' => (float) $o->total_comprador, 'sugerido' => $o->anticipoSugerido(), 'porcentaje' => $o->porcentajeAnticipo()]) : null,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $c = $request->user()->empresa();
        if (! $c instanceof Comprador) {
            throw new AccessDeniedHttpException('Los anticipos los registra el comprador.');
        }
        $d = $request->validate([
            'monto' => ['required', 'numeric', 'gt:0', 'max:10000000'],
            'referencia' => ['required', 'string', 'max:120'],
            'fecha_pago' => ['required', 'date', 'before_or_equal:today'],
            'orden_id' => ['nullable', 'integer'],
            // E34: el mismo límite que los documentos (PDF hasta 10 MB e imágenes hasta 5 MB).
            'comprobante' => ['required', ...DocumentoService::reglasArchivo()],
        ], ['fecha_pago.before_or_equal' => 'La fecha del pago no puede ser futura.', 'monto.gt' => 'Indica un monto válido.', 'comprobante.required' => 'Adjunta el comprobante del pago.',
            'comprobante.mimes' => 'El comprobante debe ser PDF o imagen (JPG, PNG o WEBP).'],
            ['fecha_pago' => 'fecha del pago', 'referencia' => 'número de operación']);
        $a = $this->anticipos->registrar($c, $d, $request->file('comprobante'));

        return response()->json(['message' => "Anticipo {$a->codigo} registrado. JCB verificará el pago.", 'id' => $a->id], 201);
    }

    public function accion(Request $request, int $id): JsonResponse
    {
        $a = Anticipo::find($id) ?? throw new NotFoundHttpException('El anticipo no existe.');
        $d = $request->validate(['accion' => ['required', Rule::in(array_keys(Anticipo::ACCIONES))], 'orden_id' => ['required_if:accion,vincular', 'nullable', 'integer'],
            'motivo' => ['required_if:accion,observar', 'nullable', 'string', 'max:300']],
            ['orden_id.required_if' => 'Elige la orden a la que se vincula el anticipo.', 'motivo.required_if' => 'Escribe qué debe corregir el comprador.']);
        $a = $this->anticipos->ejecutar($a, $d['accion'], isset($d['orden_id']) ? (int) $d['orden_id'] : null, $request->user(), $d['motivo'] ?? null);

        return response()->json(['message' => "Anticipo {$a->codigo}: {$a->estado}."]);
    }

    public function vinculables(int $id): JsonResponse
    {
        $a = Anticipo::find($id) ?? throw new NotFoundHttpException('El anticipo no existe.');

        return response()->json($this->anticipos->ordenesVinculables($a)->map(fn (Orden $o) => [
            'id' => $o->id, 'codigo' => $o->codigo, 'producto' => $o->producto->nombre, 'producto_id' => $o->producto_id, 'total' => (float) $o->total_comprador,
            'sugerido' => $o->anticipoSugerido(), 'sugerida' => $o->id === $a->orden_sugerida_id,
            'cubre' => $a->cubre($o),
        ])->values());
    }

    public function comprobante(Request $request, int $id, MediaService $media): BinaryFileResponse
    {
        $a = Anticipo::find($id) ?? throw new NotFoundHttpException('El anticipo no existe.');
        if (! $this->anticipos->puedeVerComprobante($request->user(), $a)) {
            throw new AccessDeniedHttpException('No tienes permiso para ver este comprobante.');
        }
        $ruta = $media->ruta($a->comprobante_ruta) ?? throw new NotFoundHttpException('El anticipo no tiene comprobante.');

        return Descarga::archivo($ruta, $a->comprobante_mime, $a->comprobante_nombre);
    }
}
