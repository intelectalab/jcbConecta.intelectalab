<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Caso;
use App\Models\CasoMensaje;
use App\Models\Rol;
use App\Models\User;
use App\Services\CasoService;
use App\Services\DocumentoService;
use App\Services\MediaService;
use App\Services\OrdenService;
use App\Support\Descarga;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Reclamos, devoluciones y cancelaciones (P-57, P-58). */
class CasoController extends Controller
{
    public function __construct(private readonly CasoService $casos, private readonly OrdenService $ordenes) {}

    public function index(Request $request): JsonResponse
    {
        $d = $request->validate(['estado' => ['nullable', Rule::in([...Caso::ESTADOS, 'en_curso', 'vencidos'])], 'tipo' => ['nullable', Rule::in(Caso::TIPOS)],
            'texto' => ['nullable', 'string', 'max:80']]);
        $q = $this->casos->visiblesPara($request->user());
        match ($d['estado'] ?? null) {
            null => null,
            'en_curso' => $q->whereIn('estado', Caso::EN_CURSO),
            'vencidos' => $q->whereIn('estado', Caso::EN_CURSO)->whereDate('plazo_at', '<', today()),
            default => $q->where('estado', $d['estado']),
        };
        if (! empty($d['tipo'])) {
            $q->where('tipo', $d['tipo']);
        }
        if (! empty($d['texto'])) {
            $texto = $d['texto'];
            $q->where(fn ($w) => $w->where('codigo', 'like', "%{$texto}%")->orWhere('motivo', 'like', "%{$texto}%")
                ->orWhereHas('orden', fn ($o) => $o->where('codigo', 'like', "%{$texto}%")));
        }
        $lista = $q->latest('id')->limit(300)->get();
        $todos = $this->casos->visiblesPara($request->user())->get(['id', 'estado', 'plazo_at']);

        return response()->json([
            'data' => $lista->map(fn (Caso $c) => $this->fila($c, $request->user())),
            'resumen' => [
                'en_curso' => $todos->filter->enCurso()->count(),
                'vencidos' => $todos->filter->vencido()->count(),
                'resueltos' => $todos->where('estado', Caso::RESUELTO)->count(),
            ],
            'tipos' => Caso::TIPOS,
            'estados' => Caso::ESTADOS,
        ]);
    }

    /** Órdenes sobre las que el usuario puede abrir un caso, con los tipos disponibles en cada una. */
    public function opciones(Request $request): JsonResponse
    {
        $user = $request->user();
        $ordenes = $this->ordenes->visiblesPara($user)->latest('id')->limit(200)->get();

        return response()->json($ordenes->map(fn ($o) => [
            'id' => $o->id, 'codigo' => $o->codigo, 'producto' => $o->producto->nombre, 'etapa' => $o->etapa(),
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

        return response()->json($this->fila($c, $user) + [
            'motivo' => $c->motivo,
            'abierto_por' => $c->abierto_por,
            'autor' => $esJcb ? $c->autor?->name : null,
            'resolucion' => $c->resolucion,
            'resuelto_at' => $c->resuelto_at,
            'monto_reembolso' => $c->monto_reembolso !== null && $parte !== 'fabricante' ? (float) $c->monto_reembolso : null,
            'requiere_fabricante' => $cancelacion && $c->requiereFabricante(),
            'fabricante_acepta' => $c->fabricante_acepta,
            // P-58: lo que se reembolsaría hoy. El fabricante no ve el anticipo del comprador (E7).
            'reembolso' => $cancelacion && $c->enCurso() && $parte !== 'fabricante' ? $this->casos->reembolsoCancelacion($c) : null,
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
            'evidencia' => ['nullable', ...array_slice(MediaService::reglasEvidencia(), 1)],
        ], ['motivo.min' => 'Describe el motivo con al menos 10 caracteres.'], ['motivo' => 'motivo', 'evidencia' => 'evidencia']);
        $c = $this->casos->abrir($o, $d['tipo'], $d['motivo'], $request->file('evidencia'), $request->user());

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
        $d = $request->validate(['area_rol_id' => ['nullable', Rule::exists('roles', 'id')->where('tipo', Rol::TIPO_INTERNO)]]);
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

    private function fila(Caso $c, User $user): array
    {
        return [
            'id' => $c->id, 'codigo' => $c->codigo, 'tipo' => $c->tipo, 'estado' => $c->estado,
            'orden' => ['id' => $c->orden_id, 'codigo' => $c->orden->codigo, 'cancelada' => $c->orden->cancelada_at !== null],
            'comprador' => $c->comprador->razon_social, 'fabricante' => $c->fabricante->razon_social,
            'area' => $c->area?->nombre, 'plazo' => $c->plazo_at->toDateString(), 'vencido' => $c->vencido(),
            'fecha' => $c->created_at,
        ];
    }

    private function acciones(Caso $c, User $user, ?string $parte): array
    {
        $esJcb = $parte === null;
        $cancelacion = $c->tipo === Caso::CANCELACION;
        $enCurso = $c->enCurso();
        $aprobar = $esJcb && $user->puede('casos', 'aprobar');

        return [
            'responder' => $enCurso && ($esJcb ? $user->puede('casos', 'editar') : true),
            'analizar' => $enCurso && $esJcb && $c->estado === Caso::ABIERTO && $user->puede('casos', 'editar'),
            'cerrar' => $enCurso && $esJcb && ! $cancelacion && $user->puede('casos', 'editar'),
            'responder_cancelacion' => $enCurso && $cancelacion && $parte === 'fabricante' && $c->requiereFabricante() && $c->fabricante_acepta === null,
            'aprobar_cancelacion' => $enCurso && $cancelacion && $aprobar && $c->user_id !== $user->id
                && (! $c->requiereFabricante() || $c->fabricante_acepta === true) && $c->orden->hito_actual < 4,
            'rechazar_cancelacion' => $enCurso && $cancelacion && $aprobar,
        ];
    }
}
