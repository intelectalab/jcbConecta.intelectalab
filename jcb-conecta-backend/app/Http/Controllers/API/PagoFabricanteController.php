<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\AjusteFabricante;
use App\Models\Caso;
use App\Models\Fabricante;
use App\Models\Orden;
use App\Models\PagoFabricante;
use App\Models\SolicitudPagoFabricante;
use App\Models\User;
use App\Services\DocumentoService;
use App\Services\IndicadoresService;
use App\Services\MediaService;
use App\Services\OrdenService;
use App\Services\PagoFabricanteService;
use App\Support\Descarga;
use App\Support\Formato;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * Pagos al fabricante y registro económico (JCB, F2-2): solicitudes de pago con aprobación, ajustes al saldo
 * y pagos parciales. «Mis pagos y saldos» es la vista del fabricante.
 */
class PagoFabricanteController extends Controller
{
    private const RELACIONES = ['anticipo', 'terminos', 'ordenCompraNacional', 'pagosFabricante', 'solicitudesPagoFabricante.solicitante:id,name', 'solicitudesPagoFabricante.decisor:id,name',
        'ajustesFabricante.solicitante:id,name', 'ajustesFabricante.decisor:id,name', 'ajustesFabricante.caso:id,codigo'];

    public function __construct(private readonly OrdenService $ordenes, private readonly PagoFabricanteService $pagos) {}

    public function index(Request $request, IndicadoresService $indicadores): JsonResponse
    {
        $user = $request->user();
        $lista = $this->ordenes->visiblesPara($user)->with(self::RELACIONES)->where('hito_actual', '>=', 1)->latest('id')->get();
        $porDecidir = fn ($x) => ['orden' => $x->orden_id, 'codigo_orden' => $lista->firstWhere('id', $x->orden_id)?->codigo,
            'fabricante' => $lista->firstWhere('id', $x->orden_id)?->fabricante->razon_social];

        return response()->json([
            'indicadores' => $indicadores->pagosFabricante($lista),
            'puede_aprobar' => $user->puede('pagos_fabricante', 'aprobar'),
            'puede_editar' => $user->puede('pagos_fabricante', 'editar'),
            'ordenes' => $lista->map(fn (Orden $o) => $this->fila($o))->values(),
            // Bandeja de aprobación y de pago: lo pendiente de todas las órdenes.
            'solicitudes' => $lista->flatMap->solicitudesPagoFabricante->filter->pendiente()
                ->map(fn (SolicitudPagoFabricante $s) => $this->solicitud($s, $user) + $porDecidir($s))->values(),
            'ajustes' => $lista->flatMap->ajustesFabricante->where('estado', AjusteFabricante::SOLICITADO)
                ->map(fn (AjusteFabricante $a) => $this->ajuste($a, $user) + $porDecidir($a))->values(),
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $o = $this->pagable($user, $id)->load(self::RELACIONES);

        return response()->json($this->fila($o) + [
            'documentos' => PagoFabricante::DOCUMENTOS[$o->modalidad],
            'puede_aprobar' => $user->puede('pagos_fabricante', 'aprobar'),
            'puede_editar' => $user->puede('pagos_fabricante', 'editar'),
            // La orden trae al fabricante sin su cuenta (visiblesPara): se consulta aparte.
            'cuenta' => Fabricante::find($o->fabricante_id)?->only(Fabricante::CUENTA),
            'conceptos' => SolicitudPagoFabricante::CONCEPTOS,
            'motivos' => AjusteFabricante::MOTIVOS,
            'casos' => $o->casos->map(fn (Caso $c) => ['id' => $c->id, 'codigo' => $c->codigo, 'tipo' => $c->tipo, 'estado' => $c->estado])->values(),
            'pagos' => $o->pagosFabricante->map(fn (PagoFabricante $p) => $this->pago($p))->values(),
            'solicitudes' => $o->solicitudesPagoFabricante->sortByDesc('id')->map(fn ($s) => $this->solicitud($s, $user))->values(),
            'ajustes' => $o->ajustesFabricante->sortByDesc('id')->map(fn ($a) => $this->ajuste($a, $user))->values(),
        ]);
    }

    public function solicitar(Request $request, int $id): JsonResponse
    {
        $o = $this->pagable($request->user(), $id);
        $d = $request->validate([
            'concepto' => ['required', 'in:'.implode(',', SolicitudPagoFabricante::CONCEPTOS)],
            'monto' => ['required', 'numeric', 'gt:0', 'max:10000000'],
            'nota' => ['nullable', 'string', 'max:300'],
        ], ['monto.gt' => 'Indica un importe válido.'], ['monto' => 'importe']);
        $s = $this->pagos->solicitar($o, $d, $request->user());

        return response()->json(['message' => "Solicitud {$s->codigo} enviada a aprobación."], 201);
    }

    public function aprobar(Request $request, int $solicitud): JsonResponse
    {
        $s = $this->solicitudVisible($request->user(), $solicitud);
        $this->pagos->aprobarSolicitud($s, $request->user());

        return response()->json(['message' => "Solicitud {$s->codigo} aprobada. Ya se puede registrar el pago."]);
    }

    public function rechazar(Request $request, int $solicitud): JsonResponse
    {
        $s = $this->solicitudVisible($request->user(), $solicitud);
        $d = $request->validate(['motivo' => ['required', 'string', 'max:300']], [], ['motivo' => 'motivo del rechazo']);
        $this->pagos->rechazarSolicitud($s, $d['motivo'], $request->user());

        return response()->json(['message' => "Solicitud {$s->codigo} rechazada."]);
    }

    public function pagar(Request $request, int $solicitud): JsonResponse
    {
        $s = $this->solicitudVisible($request->user(), $solicitud);
        $d = $request->validate([
            'fecha' => ['required', 'date', 'before_or_equal:today'],
            'referencia' => ['required', 'string', 'max:120'],
            // E34: el mismo límite que los documentos (PDF hasta 10 MB e imágenes hasta 5 MB).
            'comprobante' => ['nullable', ...DocumentoService::reglasArchivo()],
        ], ['fecha.before_or_equal' => 'La fecha del pago no puede ser futura.', 'comprobante.mimes' => 'El comprobante debe ser PDF o imagen (JPG, PNG o WEBP).'],
            ['referencia' => 'comprobante u operación']);
        $p = $this->pagos->registrarPago($s, $d, $request->file('comprobante'), $request->user());

        return response()->json(['message' => 'Pago de '.Formato::monto($p->monto).' registrado.'], 201);
    }

    public function proponerAjuste(Request $request, int $id): JsonResponse
    {
        $o = $this->pagable($request->user(), $id);
        $d = $request->validate([
            'monto' => ['required', 'numeric', 'not_in:0', 'between:-10000000,10000000'],
            'motivo' => ['required', 'in:'.implode(',', AjusteFabricante::MOTIVOS)],
            'detalle' => ['required', 'string', 'max:500'],
            'caso_id' => ['nullable', 'integer'],
        ], ['monto.not_in' => 'El ajuste no puede ser cero.'], ['monto' => 'importe del ajuste']);
        $a = $this->pagos->proponerAjuste($o, $d, $request->user());

        return response()->json(['message' => "Ajuste {$a->codigo} enviado a aprobación."], 201);
    }

    public function aprobarAjuste(Request $request, int $ajuste): JsonResponse
    {
        $a = $this->ajusteVisible($request->user(), $ajuste);
        $this->pagos->aprobarAjuste($a, $request->user());

        return response()->json(['message' => "Ajuste {$a->codigo} aprobado: el saldo del fabricante ya lo incluye."]);
    }

    public function rechazarAjuste(Request $request, int $ajuste): JsonResponse
    {
        $a = $this->ajusteVisible($request->user(), $ajuste);
        $d = $request->validate(['motivo' => ['required', 'string', 'max:300']], [], ['motivo' => 'motivo del rechazo']);
        $this->pagos->rechazarAjuste($a, $d['motivo'], $request->user());

        return response()->json(['message' => "Ajuste {$a->codigo} rechazado."]);
    }

    /** «Mis pagos y saldos» del fabricante: por orden, valor, ajustes aprobados, pagos y saldo. */
    public function misPagos(Request $request): JsonResponse
    {
        $lista = $this->ordenes->visiblesPara($request->user())->with(['pagosFabricante', 'ajustesFabricante', 'solicitudesPagoFabricante', 'ordenCompraNacional'])
            ->where('hito_actual', '>=', 1)->latest('id')->get();
        $vigentes = $lista->reject->estaCancelada();

        return response()->json([
            'indicadores' => [
                'por_cobrar' => round((float) $vigentes->sum(fn (Orden $o) => $o->saldoFabricante()), 2),
                'cobrado' => round((float) $lista->sum(fn (Orden $o) => $o->pagadoFabricante()), 2),
                'ajustes' => round((float) $lista->sum(fn (Orden $o) => $o->ajustesAprobados()), 2),
                'en_camino' => round((float) $vigentes->sum(fn (Orden $o) => $o->solicitudesPagoFabricante->where('estado', SolicitudPagoFabricante::APROBADO)->sum('monto')), 2),
            ],
            'ordenes' => $lista->map(fn (Orden $o) => [
                'id' => $o->id, 'codigo' => $o->codigo, 'etapa' => $o->etapa(), 'modalidad' => $o->modalidad,
                'orden_nacional' => $o->ordenCompraNacional?->codigo,
                'valor' => (float) $o->valor_mercaderia, 'ajustes' => $o->ajustesAprobados(), 'total' => $o->totalFabricante(),
                'pagado' => $o->pagadoFabricante(), 'saldo' => $o->saldoFabricante(), 'estado' => PagoFabricanteService::estadoPago($o),
                'pagos' => $o->pagosFabricante->map(fn (PagoFabricante $p) => $this->pago($p))->values(),
                'detalle_ajustes' => $o->ajustesFabricante->where('estado', AjusteFabricante::APROBADO)->map(fn (AjusteFabricante $a) => [
                    'codigo' => $a->codigo, 'monto' => (float) $a->monto, 'motivo' => $a->motivo, 'detalle' => $a->detalle, 'fecha' => $a->decidido_at?->toDateString(),
                ])->values(),
            ])->values(),
        ]);
    }

    public function comprobante(Request $request, int $pago, MediaService $media): BinaryFileResponse
    {
        $p = PagoFabricante::find($pago) ?? throw new NotFoundHttpException('El pago no existe.');
        $this->ordenes->propia($request->user(), $p->orden_id);
        $ruta = $media->ruta($p->comprobante_ruta) ?? throw new NotFoundHttpException('El pago no tiene comprobante.');

        return Descarga::archivo($ruta, $p->comprobante_mime, $p->comprobante_nombre);
    }

    private function fila(Orden $o): array
    {
        return [
            'id' => $o->id, 'codigo' => $o->codigo, 'fabricante' => $o->fabricante->razon_social, 'fabricante_id' => $o->fabricante_id, 'modalidad' => $o->modalidad,
            'modalidad_nombre' => Orden::MODALIDADES[$o->modalidad], 'etapa' => $o->etapa(), 'cancelada' => $o->estaCancelada(),
            'valor' => (float) $o->valor_mercaderia, 'monto_jcb' => (float) $o->monto_jcb, 'ajustes_aprobados' => $o->ajustesAprobados(),
            'total' => $o->totalFabricante(), 'pagado' => $o->pagadoFabricante(), 'saldo' => $o->saldoFabricante(),
            'comprometido' => $o->comprometidoFabricante(), 'disponible' => $o->motivoNoPagable() ? 0.0 : $o->disponibleParaSolicitar(),
            // D-31: el tope de lo que se paga es lo que el comprador ya pagó.
            'cobrado' => $o->cobrado(), 'motivo_no_pagable' => $o->estaCancelada() ? null : $o->motivoNoPagable(),
            'estado_pago' => PagoFabricanteService::estadoPago($o),
        ];
    }

    private function pago(PagoFabricante $p): array
    {
        return ['id' => $p->id, 'fecha' => $p->fecha->toDateString(), 'monto' => (float) $p->monto, 'referencia' => $p->referencia,
            'concepto' => $p->concepto, 'comprobante' => $p->comprobante_ruta !== null, 'comprobante_nombre' => $p->comprobante_nombre];
    }

    /** puedo_decidir: tiene «Aprobar» y no la pidió él (P-47). */
    private function solicitud(SolicitudPagoFabricante $s, User $user): array
    {
        return ['id' => $s->id, 'codigo' => $s->codigo, 'concepto' => $s->concepto, 'monto' => (float) $s->monto, 'nota' => $s->nota,
            'estado' => $s->estado, 'solicitado_por' => $s->solicitante?->name, 'fecha' => $s->created_at->toDateString(),
            'decidido_por' => $s->decisor?->name, 'decidido_at' => $s->decidido_at?->toDateString(), 'motivo_rechazo' => $s->motivo_rechazo,
            'propia' => $s->solicitado_por === $user->id,
            'puedo_decidir' => $s->pendiente() && $s->solicitado_por !== $user->id && $user->puede('pagos_fabricante', 'aprobar')];
    }

    private function ajuste(AjusteFabricante $a, User $user): array
    {
        return ['id' => $a->id, 'codigo' => $a->codigo, 'monto' => (float) $a->monto, 'motivo' => $a->motivo, 'detalle' => $a->detalle,
            'origen' => $a->origen, 'caso' => $a->caso?->codigo, 'estado' => $a->estado, 'solicitado_por' => $a->solicitante?->name,
            'fecha' => $a->created_at->toDateString(), 'decidido_por' => $a->decisor?->name, 'motivo_rechazo' => $a->motivo_rechazo,
            'propia' => $a->solicitado_por === $user->id,
            'puedo_decidir' => $a->estado === AjusteFabricante::SOLICITADO && $a->solicitado_por !== $user->id && $user->puede('pagos_fabricante', 'aprobar')];
    }

    private function pagable(User $user, int $id): Orden
    {
        $o = $this->ordenes->propia($user, $id);
        if ($o->hito_actual < 1) {
            throw new NotFoundHttpException('La orden aún no tiene anticipo confirmado.');
        }

        return $o;
    }

    private function solicitudVisible(User $user, int $id): SolicitudPagoFabricante
    {
        $s = SolicitudPagoFabricante::with('solicitante')->find($id) ?? throw new NotFoundHttpException('La solicitud no existe.');
        $this->ordenes->propia($user, $s->orden_id);

        return $s;
    }

    private function ajusteVisible(User $user, int $id): AjusteFabricante
    {
        $a = AjusteFabricante::with('solicitante')->find($id) ?? throw new NotFoundHttpException('El ajuste no existe.');
        $this->ordenes->propia($user, $a->orden_id);

        return $a;
    }
}
