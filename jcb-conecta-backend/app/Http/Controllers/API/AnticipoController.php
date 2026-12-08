<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Anticipo;
use App\Models\Comprador;
use App\Models\Orden;
use App\Services\AnticipoService;
use App\Services\IndicadoresService;
use App\Services\MediaService;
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
        $lista = Anticipo::with(['comprador:id,razon_social', 'orden:id,codigo', 'ordenSugerida:id,codigo'])
            ->when($esComprador, fn ($q) => $q->where('comprador_id', $c->id))
            ->latest('id')->get();

        return response()->json([
            'estados' => Anticipo::ESTADOS,
            'indicadores' => $this->indicadores->anticipos($esComprador ? $c->id : null),
            'anticipos' => $lista->map(fn (Anticipo $a) => [
                'id' => $a->id, 'codigo' => $a->codigo, 'comprador' => $a->comprador->razon_social, 'monto' => (float) $a->monto,
                'moneda' => $a->moneda, 'referencia' => $a->referencia, 'fecha_pago' => $a->fecha_pago->toDateString(), 'estado' => $a->estado,
                'orden' => $a->orden?->codigo, 'orden_id' => $a->orden_id, 'orden_sugerida' => $a->ordenSugerida?->codigo, 'orden_sugerida_id' => $a->orden_sugerida_id,
                'comprobante' => $a->comprobante_ruta !== null, 'comprobante_nombre' => $a->comprobante_nombre,
                'acciones' => $esComprador ? [] : $a->accionesDisponibles(), 'fecha' => $a->created_at,
            ]),
            // El comprador elige a qué orden corresponde el pago; el monto se sugiere según la condición de pago.
            'ordenes_pendientes' => $esComprador ? Orden::where('comprador_id', $c->id)->vigentes()->where('hito_actual', 0)->whereDoesntHave('anticipo')
                ->whereNotIn('id', Anticipo::whereIn('estado', [Anticipo::PENDIENTE, Anticipo::EN_VERIFICACION, Anticipo::CONFIRMADO])
                    ->whereNotNull('orden_sugerida_id')->select('orden_sugerida_id'))
                ->with('producto:id,nombre')->latest('id')->get()
                ->map(fn (Orden $o) => ['id' => $o->id, 'codigo' => $o->codigo, 'producto' => $o->producto->nombre,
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
            'comprobante' => ['nullable', ...\App\Services\DocumentoService::reglasArchivo()],
        ], ['fecha_pago.before_or_equal' => 'La fecha del pago no puede ser futura.', 'monto.gt' => 'Indica un monto válido.',
            'comprobante.mimes' => 'El comprobante debe ser PDF o imagen (JPG, PNG o WEBP).'],
            ['fecha_pago' => 'fecha del pago', 'referencia' => 'referencia de la transferencia']);
        $a = $this->anticipos->registrar($c, $d, $request->file('comprobante'));

        return response()->json(['message' => "Anticipo {$a->codigo} registrado. JCB verificará el pago.", 'id' => $a->id], 201);
    }

    public function accion(Request $request, int $id): JsonResponse
    {
        $a = Anticipo::find($id) ?? throw new NotFoundHttpException('El anticipo no existe.');
        $d = $request->validate(['accion' => ['required', Rule::in(array_keys(Anticipo::ACCIONES))], 'orden_id' => ['required_if:accion,vincular', 'nullable', 'integer']],
            ['orden_id.required_if' => 'Elige la orden a la que se vincula el anticipo.']);
        // P-47: devolver dinero es una aprobación.
        if (in_array($d['accion'], Anticipo::ACCIONES_APROBAR, true) && ! $request->user()->puede('advance', 'aprobar')) {
            throw new AccessDeniedHttpException('Reembolsar un anticipo requiere el nivel «Aprobar» en ADVANCE CONTROL.');
        }
        $a = $this->anticipos->ejecutar($a, $d['accion'], isset($d['orden_id']) ? (int) $d['orden_id'] : null);

        return response()->json(['message' => "Anticipo {$a->codigo}: {$a->estado}."]);
    }

    public function vinculables(int $id): JsonResponse
    {
        $a = Anticipo::find($id) ?? throw new NotFoundHttpException('El anticipo no existe.');

        return response()->json($this->anticipos->ordenesVinculables($a)->map(fn (Orden $o) => [
            'id' => $o->id, 'codigo' => $o->codigo, 'producto' => $o->producto->nombre, 'total' => (float) $o->total_comprador,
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

        return \App\Support\Descarga::archivo($ruta, $a->comprobante_mime, $a->comprobante_nombre);
    }
}
