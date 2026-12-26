<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Caso;
use App\Models\CasoMensaje;
use App\Models\Rol;
use App\Models\User;
use App\Services\CasoService;
use App\Services\MediaService;
use App\Services\OrdenService;
use App\Support\Descarga;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Reclamos, devoluciones y cancelaciones (P-57, P-58). */
class CasoController extends Controller
{
    public function __construct(private readonly CasoService $casos, private readonly OrdenService $ordenes) {}

    public function index(Request $request): JsonResponse
    {
        $d = $request->validate(['estado' => ['nullable', Rule::in([...Caso::ESTADOS, 'en_curso', 'vencidos'])]]);
        $q = $this->casos->visiblesPara($request->user());
        match ($d['estado'] ?? null) {
            null => null,
            'en_curso' => $q->whereIn('estado', Caso::EN_CURSO),
            'vencidos' => $q->whereIn('estado', Caso::EN_CURSO)->whereDate('plazo_at', '<', today()),
            default => $q->where('estado', $d['estado']),
        };
        $lista = $q->latest('id')->limit(300)->get();
        $enCurso = implode(',', array_map(fn ($e) => DB::getPdo()->quote($e), Caso::EN_CURSO));
        $resumen = $this->casos->visiblesPara($request->user())->setEagerLoads([])->toBase()
            ->selectRaw("COALESCE(SUM(CASE WHEN estado IN ({$enCurso}) THEN 1 ELSE 0 END), 0) AS en_curso, COALESCE(SUM(CASE WHEN estado IN ({$enCurso}) AND plazo_at < ? THEN 1 ELSE 0 END), 0) AS vencidos, COALESCE(SUM(CASE WHEN estado = ? THEN 1 ELSE 0 END), 0) AS resueltos",
                [today()->toDateString(), Caso::RESUELTO])
            ->first();

        return response()->json([
            'data' => $lista->map(fn (Caso $c) => $this->fila($c)),
            'resumen' => array_map('intval', (array) $resumen),
            'tipos' => Caso::TIPOS,
            'estados' => Caso::ESTADOS,
            'puede_abrir' => $request->user()->empresa() !== null || $request->user()->puede('casos', 'editar'),
        ]);
    }

    /** Órdenes sobre las que el usuario puede abrir un caso, con los tipos disponibles en cada una. */
    public function opciones(Request $request): JsonResponse
    {
        $user = $request->user();
        $ordenes = $this->ordenes->visiblesPara($user)->latest('id')->limit(200)->get();

        return response()->json($ordenes->map(fn ($o) => [
            'id' => $o->id, 'codigo' => $o->codigo, 'producto' => $o->producto->nombre, 'producto_id' => $o->producto_id, 'etapa' => $o->etapa(),
            'tipos' => $this->casos->tiposDisponibles($o, $user),
        ])->filter(fn ($o) => collect($o['tipos'])->contains(null))->values());
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $c = $this->casos->propio($user, $id);
        $c->load(['mensajes.autor:id,name', 'autor:id,name', 'orden.anticipo', 'orden.comprador', 'orden.fabricante']);
        $parte = $this->ordenes->parte($user);
        $esJcb = $parte === null;
        $cancelacion = $c->tipo === Caso::CANCELACION;

        return response()->json($this->fila($c) + [
            'motivo' => $c->motivo, 'cantidad_afectada' => $c->cantidad_afectada,
            'abierto_por' => $c->abierto_por,
            'autor' => $esJcb ? $c->autor?->name : null,
            'resolucion' => $c->resolucion,
            'resuelto_at' => $c->resuelto_at,
            'monto_reembolso' => $c->monto_reembolso !== null && $parte !== 'fabricante' ? (float) $c->monto_reembolso : null,
            'requiere_fabricante' => $cancelacion && $c->requiereFabricante(),
            'fabricante_acepta' => $c->fabricante_acepta,
            // P-58: lo que se reembolsaría hoy. El fabricante no ve el anticipo del comprador (E7).
            'reembolso' => $cancelacion && $c->enCurso() && $parte !== 'fabricante' ? $this->casos->reembolsoCancelacion($c, $c->orden) : null,
            'mensajes' => $c->mensajes->map(fn (CasoMensaje $m) => [
                'id' => $m->id, 'parte' => $m->parte, 'texto' => $m->texto, 'fecha' => $m->created_at,
                'autor' => $esJcb || $m->parte === $parte ? $m->autor?->name : null,
                'adjunto' => $m->adjunto_ruta ? ['nombre' => $m->adjunto_nombre, 'mime' => $m->adjunto_mime] : null,
            ]),
            'areas' => $esJcb ? Rol::where('tipo', Rol::TIPO_INTERNO)->orderBy('orden')->get(['id', 'nombre']) : [],
            'acciones' => $this->acciones($c, $user, $parte),
        ]);
    }

    public function store(Request $request, int $id): JsonResponse
    {
        $o = $this->ordenes->propia($request->user(), $id);
        $d = $request->validate([
            'tipo' => ['required', Rule::in(Caso::TIPOS)],
            'motivo' => ['required', 'string', 'min:10', 'max:2000'],
            // D-27: opcionales para no romper la app instalada.
            'asunto' => ['nullable', Rule::in(Caso::ASUNTOS)], 'prioridad' => ['nullable', Rule::in(Caso::PRIORIDADES)],
            'cantidad_afectada' => ['nullable', 'integer', 'min:1', "max:{$o->cantidad}"],
            'evidencia' => ['nullable', ...array_slice(MediaService::reglasEvidencia(), 1)],
        ], ['motivo.min' => 'Describe el motivo con al menos 10 caracteres.',
            'cantidad_afectada.max' => "La orden es de {$o->cantidad} unidades."], ['motivo' => 'motivo', 'evidencia' => 'evidencia', 'cantidad_afectada' => 'cantidad afectada']);
        $c = $this->casos->abrir($o, $d['tipo'], $d['motivo'], $request->file('evidencia'), $request->user(),
            \Illuminate\Support\Arr::only($d, ['asunto', 'prioridad', 'cantidad_afectada']));

        return response()->json(['message' => "Caso {$c->codigo} registrado. Plazo de respuesta: {$c->plazo_at->format('d/m/Y')}.", 'id' => $c->id], 201);
    }

    public function responder(Request $request, int $id): JsonResponse
    {
        $c = $this->casos->propio($request->user(), $id);
        $d = $request->validate([
            'texto' => ['required', 'string', 'max:2000'],
            'adjunto' => ['nullable', ...array_slice(MediaService::reglasEvidencia(), 1)],
        ], [], ['texto' => 'mensaje', 'adjunto' => 'archivo']);
        $this->casos->responder($c, $d['texto'], $request->file('adjunto'), $request->user());

        return response()->json(['message' => 'Mensaje enviado.'], 201);
    }

    public function adjunto(Request $request, int $mensaje, MediaService $media): BinaryFileResponse
    {
        $m = CasoMensaje::find($mensaje) ?? throw new NotFoundHttpException('El archivo no existe.');
        if (! $this->casos->puedeVerAdjunto($request->user(), $m)) {
            throw new NotFoundHttpException('El archivo no existe.');
        }
        $ruta = $media->ruta($m->adjunto_ruta) ?? throw new NotFoundHttpException('El archivo no existe.');

        return Descarga::archivo($ruta, $m->adjunto_mime, $m->adjunto_nombre);
    }

    public function analizar(Request $request, int $id): JsonResponse
    {
        $c = $this->casos->propio($request->user(), $id);
        $d = $request->validate(['area_rol_id' => ['nullable', 'integer', Rule::exists('roles', 'id')->where('tipo', Rol::TIPO_INTERNO)]]);
        $this->casos->analizar($c, $d['area_rol_id'] ?? null, $request->user());

        return response()->json(['message' => "Caso {$c->codigo} en análisis."]);
    }

    public function cerrar(Request $request, int $id): JsonResponse
    {
        $c = $this->casos->propio($request->user(), $id);
        $d = $this->validarResolucion($request, true);
        $this->casos->cerrar($c, $d['estado'], $d['resolucion'], $request->user());

        return response()->json(['message' => "Caso {$c->codigo}: {$d['estado']}."]);
    }

    public function responderCancelacion(Request $request, int $id): JsonResponse
    {
        $c = $this->casos->propio($request->user(), $id);
        $d = $request->validate(['acepta' => ['required', 'boolean'], 'comentario' => ['nullable', 'string', 'max:1000']]);
        $this->casos->responderCancelacion($c, (bool) $d['acepta'], $d['comentario'] ?? null, $request->user());

        return response()->json(['message' => 'Respuesta registrada. JCB decidirá la cancelación.']);
    }

    public function aprobarCancelacion(Request $request, int $id): JsonResponse
    {
        $c = $this->casos->propio($request->user(), $id);
        $d = $this->validarResolucion($request, false);
        $this->casos->aprobarCancelacion($c, $d['resolucion'], $request->user());

        return response()->json(['message' => "Orden {$c->orden->codigo} cancelada."]);
    }

    public function rechazarCancelacion(Request $request, int $id): JsonResponse
    {
        $c = $this->casos->propio($request->user(), $id);
        $d = $this->validarResolucion($request, false);
        $this->casos->rechazarCancelacion($c, $d['resolucion'], $request->user());

        return response()->json(['message' => "Solicitud de cancelación {$c->codigo} rechazada."]);
    }

    private function validarResolucion(Request $request, bool $conEstado): array
    {
        return $request->validate(array_filter([
            'estado' => $conEstado ? ['required', Rule::in([Caso::RESUELTO, Caso::RECHAZADO])] : null,
            'resolucion' => ['required', 'string', 'min:5', 'max:2000'],
        ]), ['resolucion.required' => 'Escribe la respuesta para las partes.'], ['resolucion' => 'respuesta']);
    }

    private function fila(Caso $c): array
    {
        return [
            'id' => $c->id, 'codigo' => $c->codigo, 'tipo' => $c->tipo, 'estado' => $c->estado, 'asunto' => $c->asunto, 'prioridad' => $c->prioridad,
            'orden' => ['id' => $c->orden_id, 'codigo' => $c->orden->codigo, 'cancelada' => $c->orden->estaCancelada()],
            'comprador' => $c->comprador->razon_social, 'comprador_id' => $c->comprador_id, 'fabricante' => $c->fabricante->razon_social, 'fabricante_id' => $c->fabricante_id,
            'area' => $c->area?->nombre, 'plazo' => $c->plazo_at->toDateString(), 'vencido' => $c->vencido(),
            'fecha' => $c->created_at,
        ];
    }

    private function acciones(Caso $c, User $user, ?string $parte): array
    {
        $esJcb = $parte === null;
        $cancelacion = $c->tipo === Caso::CANCELACION;
        $enCurso = $c->enCurso();
        $nivel = $esJcb ? $user->nivelEn('casos') : null;
        $editar = Rol::alcanza($nivel, 'editar');
        $aprobar = Rol::alcanza($nivel, 'aprobar');

        return [
            'responder' => $enCurso && (! $esJcb || $editar),
            'analizar' => $enCurso && $editar && $c->estado === Caso::ABIERTO,
            'cerrar' => $enCurso && $editar && ! $cancelacion,
            'responder_cancelacion' => $enCurso && $cancelacion && $parte === 'fabricante' && $c->requiereFabricante() && $c->fabricante_acepta === null,
            'aprobar_cancelacion' => $aprobar && $this->casos->motivoNoAprobar($c, $user) === null,
            'rechazar_cancelacion' => $enCurso && $cancelacion && $aprobar,
        ];
    }
}
