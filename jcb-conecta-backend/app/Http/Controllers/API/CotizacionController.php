<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Comprador;
use App\Models\Cotizacion;
use App\Models\Fabricante;
use App\Models\Producto;
use App\Services\CotizacionService;
use App\Services\MediaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Cotizaciones: la misma API para JCB (todas), el comprador (las suyas) y el fabricante (las recibidas). */
class CotizacionController extends Controller
{
    public function __construct(private readonly CotizacionService $cotizaciones, private readonly MediaService $media) {}

    public function index(Request $request): JsonResponse
    {
        $request->validate(['estado' => ['nullable', Rule::in(Cotizacion::ESTADOS)]]);
        $comprador = $request->user()->empresa() instanceof Comprador;

        return response()->json([
            'estados' => Cotizacion::ESTADOS,
            // E44: JCB con nivel «Aprobar» en Cotizaciones puede anular las que no tienen orden.
            'puede_anular' => ! $request->user()->empresa() && $request->user()->nivelEn('cotizaciones') === 'aprobar',
            'cotizaciones' => $this->cotizaciones->visiblesPara($request->user())
                ->when($request->input('estado'), fn ($q, $e) => $q->where('estado', $e))
                ->latest('id')->get()->map(fn (Cotizacion $q) => $this->fila($q, $comprador)),
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $q = $this->propia($request, $id);
        $e = $request->user()->empresa();

        $reventa = $e instanceof Comprador && $q->orden?->modalidad === 'B';

        return response()->json($this->fila($q, $e instanceof Comprador) + [
            'indicaciones' => $q->indicaciones, 'especificaciones' => $q->especificaciones, 'incoterm' => $q->incoterm,
            'fecha_requerida' => $q->fecha_requerida?->toDateString(), 'validez_dias' => $q->validez_dias,
            'vence_el' => $q->vence_el?->toDateString(), 'condicion_pago' => $q->condicion_pago,
            'pedido_minimo' => $q->producto->pedido_minimo,
            'variantes' => $q->variantes->map->only('color', 'talla', 'cantidad'),
            'escalas' => $reventa ? [] : $q->escalas->map(fn ($x) => ['desde' => $x->desde_cantidad, 'precio' => $x->precioSinImpuesto()]),
            'contraoferta' => $q->contraoferta?->only('precio', 'precio_incluye_impuesto', 'comentario', 'estado'),
            'motivo_no_aceptable' => $e instanceof Comprador ? $q->motivoNoAceptable() : null,
            'modalidades' => $e instanceof Comprador && $q->estado === Cotizacion::RESPONDIDA ? $this->cotizaciones->previaModalidades($q) : null,
            'escalas_sugeridas' => $e instanceof Fabricante && $q->estado === Cotizacion::SOLICITADA ? $this->cotizaciones->escalasSugeridas($q) : null,
            'condiciones_pago' => Cotizacion::CONDICIONES_PAGO,
            'validez_por_defecto' => (int) \App\Support\Reglas::valor('cotizacion_validez_dias'),
            // E22: contraoferta sugerida con el descuento configurable.
            'precio_sugerido_contraoferta' => $q->precio_unitario !== null ? round($q->precioSinImpuesto() * (1 - (float) \App\Support\Reglas::valor('contraoferta_descuento_sugerido') / 100), 2) : null,
            // E44: motivo de la anulación de JCB y si el usuario de JCB aún puede anularla.
            'motivo_anulacion' => $q->motivo_anulacion,
            'puede_anular' => ! $e && $request->user()->nivelEn('cotizaciones') === 'aprobar'
                && in_array($q->estado, [Cotizacion::SOLICITADA, Cotizacion::RESPONDIDA], true) && ! $q->orden,
        ]);
    }

    /**
     * E45: la cotización en PDF, con el formato de una cotización formal. La descarga cada parte con lo que ve en
     * pantalla (el comprador con orden en B ve el precio de reventa). Solo si el fabricante ya puso precio.
     */
    public function pdf(Request $request, int $id): Response
    {
        $d = $this->show($request, $id)->getData(true);
        if ($d['precio'] === null) {
            throw \Illuminate\Validation\ValidationException::withMessages(['cotizacion' => 'La cotización aún no tiene precio: se descarga cuando el fabricante la responda.']);
        }
        app(\App\Services\BitacoraService::class)->registrar("Descargó la cotización {$d['codigo']} en PDF", 'Cotizaciones', Cotizacion::find($id));

        return Pdf::setOption(['isFontSubsettingEnabled' => true])->loadView('pdf.cotizacion', [
            'd' => $d, 'titulo' => 'Cotización', 'subtitulo' => $d['codigo'], 'jcb' => config('jcb.empresa'), 'emitido' => now(),
        ])->setPaper('a4')->download("Cotizacion {$d['codigo']}.pdf");
    }

    /** E44 (D-25): JCB anula una cotización sin orden, con motivo. */
    public function anular(Request $request, int $id): JsonResponse
    {
        if ($request->user()->empresa()) {
            throw new AccessDeniedHttpException('Solo JCB puede anular una cotización.');
        }
        $q = $this->propia($request, $id);
        $d = $request->validate(['motivo' => ['required', 'string', 'min:5', 'max:500']], [], ['motivo' => 'motivo']);
        $this->cotizaciones->anular($q, trim($d['motivo']), $request->user());

        return response()->json(['message' => "Cotización {$q->codigo} anulada."]);
    }

    /** Uso del límite mensual del plan del comprador (para avisar antes de cotizar). */
    public function uso(Request $request): JsonResponse
    {
        $c = $this->comprador($request);

        return response()->json(['plan' => $c->plan->nombre, 'usadas' => $this->cotizaciones->usadasEnElMes($c), 'limite' => $c->plan->limite_cotizaciones_mes,
            'incoterms' => Cotizacion::INCOTERMS]);
    }

    public function store(Request $request): JsonResponse
    {
        $c = $this->comprador($request);
        $d = $request->validate([
            'producto_id' => ['required', 'integer'],
            'cantidad' => ['required_without:variantes', 'nullable', 'integer', 'min:1', 'max:'.CotizacionService::CANTIDAD_MAXIMA],
            'indicaciones' => ['nullable', 'string', 'max:1000'],
            'solicita_muestra' => ['nullable', 'boolean'],
            'incoterm' => ['nullable', Rule::in(Cotizacion::INCOTERMS)],
            'fecha_requerida' => ['nullable', 'date', 'after_or_equal:today'],
            'especificaciones' => ['nullable', 'string', 'max:2000'],
            'variantes' => ['nullable', 'array', 'max:200'],
            'variantes.*.color' => ['required', 'string', 'max:40'],
            'variantes.*.talla' => ['required', 'string', 'max:20'],
            'variantes.*.cantidad' => ['required', 'integer', 'min:0', 'max:'.CotizacionService::CANTIDAD_MAXIMA],
        ], ['fecha_requerida.after_or_equal' => 'La fecha requerida no puede ser anterior a hoy.'], ['fecha_requerida' => 'fecha requerida']);
        $p = Producto::find($d['producto_id']) ?? throw new NotFoundHttpException('El producto no existe.');
        $q = $this->cotizaciones->solicitar($c, $p, $d, $request->user());

        return response()->json(['message' => "Cotización {$q->codigo} enviada al fabricante.", 'id' => $q->id], 201);
    }

    public function responder(Request $request, int $id): JsonResponse
    {
        $q = $this->propia($request, $id, 'fabricante');
        $d = $request->validate([
            'escalas' => ['required', 'array', 'min:1', 'max:5'],
            'escalas.*.desde' => ['required', 'integer', 'min:1', 'max:'.CotizacionService::CANTIDAD_MAXIMA],
            'escalas.*.precio' => ['required', 'numeric', 'gt:0', 'max:100000'],
            'plazo_dias' => ['required', 'integer', 'min:1', 'max:365'],
            'validez_dias' => ['required', 'integer', 'min:1', 'max:90'],
            'condicion_pago' => ['required', Rule::in(Cotizacion::CONDICIONES_PAGO)],
            'precio_incluye_impuesto' => ['required', 'boolean'],
        ], ['escalas.*.precio.gt' => 'Cada precio debe ser mayor que cero.'],
            ['plazo_dias' => 'plazo de entrega', 'validez_dias' => 'validez de la oferta', 'condicion_pago' => 'condición de pago', 'precio_incluye_impuesto' => 'impuesto', 'escalas.*.desde' => 'cantidad desde']);
        $this->cotizaciones->responder($q, $d);

        return response()->json(['message' => 'Cotización enviada: '.\App\Support\Formato::monto($q->precioSinImpuesto()).' por unidad para '.\App\Support\Formato::numero($q->cantidad).' u.']);
    }

    public function rechazar(Request $request, int $id): JsonResponse
    {
        $this->cotizaciones->rechazar($this->propia($request, $id, 'comprador'));

        return response()->json(['message' => 'Cotización rechazada.']);
    }

    public function contraoferta(Request $request, int $id): JsonResponse
    {
        $q = $this->propia($request, $id, 'comprador');
        $d = $request->validate(['precio' => ['required', 'numeric', 'gt:0', 'max:100000'], 'comentario' => ['nullable', 'string', 'max:255']],
            ['precio.gt' => 'Indica un precio válido.'], ['precio' => 'precio propuesto']);
        $this->cotizaciones->contraofertar($q, (float) $d['precio'], $d['comentario'] ?? null);

        return response()->json(['message' => 'Contraoferta enviada.']);
    }

    public function resolverContraoferta(Request $request, int $id): JsonResponse
    {
        $q = $this->propia($request, $id, 'fabricante');
        $d = $request->validate(['aceptar' => ['required', 'boolean']]);
        $this->cotizaciones->resolverContraoferta($q, (bool) $d['aceptar']);

        return response()->json(['message' => $d['aceptar'] ? 'Precio actualizado.' : 'Se mantiene el precio.']);
    }

    public function aceptar(Request $request, int $id): JsonResponse
    {
        $q = $this->propia($request, $id, 'comprador');
        $d = $request->validate(['modalidad' => ['required', Rule::in(['A', 'B'])]]);
        $o = $this->cotizaciones->aceptar($q, $d['modalidad']);

        return response()->json(['message' => "Orden {$o->codigo} creada con modalidad {$o->modalidad}.", 'orden' => $o->codigo]);
    }

    /** Fila de la cotización. Para el comprador con orden en B (P-34, E8): precio y total de reventa, no los del fabricante. */
    private function fila(Cotizacion $q, bool $comprador = false): array
    {
        $img = $q->producto->imagenes->first();
        $reventa = $comprador && $q->orden?->modalidad === 'B';

        return [
            'id' => $q->id, 'codigo' => $q->codigo, 'fecha' => $q->created_at, 'estado' => $q->estado,
            'comprador' => $q->comprador->razon_social, 'comprador_id' => $q->comprador_id, 'ciudad' => $q->comprador->ciudad, 'fabricante' => $q->fabricante->razon_social, 'fabricante_id' => $q->fabricante_id,
            'fabricante_id' => $q->fabricante_id,
            'producto' => $q->producto->nombre, 'producto_id' => $q->producto_id, 'imagen' => $img ? $this->media->urlImagen($img) : null,
            'cantidad' => $q->cantidad, 'precio_incluye_impuesto' => (bool) $q->precio_incluye_impuesto,
            'precio' => $reventa ? round((float) $q->orden->total_comprador / $q->cantidad, 2) : $q->precioSinImpuesto(),
            'total' => $reventa ? (float) $q->orden->total_comprador : $q->total(), 'plazo_dias' => $q->plazo_dias, 'solicita_muestra' => $q->solicita_muestra,
            'muestra' => $q->muestra?->only('codigo', 'estado'), 'orden' => $q->orden?->codigo, 'orden_id' => $q->orden?->id,
            'contraoferta_pendiente' => $q->contraoferta?->estado === \App\Models\Contraoferta::PENDIENTE,
        ];
    }

    /** La cotización si el usuario puede verla (y, si se indica, si es esa parte). */
    private function propia(Request $request, int $id, ?string $parte = null): Cotizacion
    {
        $user = $request->user();
        $q = $this->cotizaciones->visiblesPara($user)->find($id) ?? throw new NotFoundHttpException('La cotización no existe.');
        if ($parte && $user->empresa()?->tipoEmpresa() !== $parte) {
            throw new AccessDeniedHttpException('Esta acción le corresponde a la otra parte.');
        }

        return $q;
    }

    private function comprador(Request $request): Comprador
    {
        $e = $request->user()->empresa();

        return $e instanceof Comprador ? $e : throw new AccessDeniedHttpException('Esta opción es solo para compradores.');
    }
}
