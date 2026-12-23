<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Comunicado;
use App\Models\Ticket;
use App\Services\SoporteService;
use App\Support\Reglas;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Ayuda y soporte (preguntas frecuentes, primeros pasos, tickets) y Comunicados. */
class SoporteController extends Controller
{
    public function __construct(private readonly SoporteService $soporte) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $horas = (string) (int) Reglas::valor('incidencia_horas');

        return response()->json([
            'soporte' => $this->soporte->esSoporte($user),
            'faq' => collect(SoporteService::FAQ)->map(fn ($f) => ['pregunta' => $f[0], 'respuesta' => str_replace(':horas', $horas, $f[1])]),
            'primeros_pasos' => $this->soporte->primerosPasos($user),
            // D-27: opciones del ticket nuevo.
            'areas' => Ticket::AREAS, 'prioridades' => Ticket::PRIORIDADES,
            'ordenes' => $user->empresa() ? $this->soporte->ordenesPara($user) : [],
            'tickets' => $this->soporte->ticketsPara($user)->latest('id')->get()->map(fn (Ticket $t) => [
                'id' => $t->id, 'codigo' => $t->codigo, 'asunto' => $t->asunto, 'estado' => $t->estado, 'fecha' => $t->created_at,
                'area' => $t->area, 'prioridad' => $t->prioridad, 'orden' => $t->orden?->only('id', 'codigo'),
                'autor' => $t->usuario?->name, 'empresa' => $t->empresa?->razon_social,
                'mensajes' => $t->mensajes->map(fn ($m) => ['id' => $m->id, 'de_jcb' => $m->de_jcb, 'mensaje' => $m->mensaje, 'autor' => $m->de_jcb ? 'Soporte JCB' : $m->usuario?->name, 'fecha' => $m->created_at]),
            ]),
        ]);
    }

    public function abrir(Request $request): JsonResponse
    {
        $d = $request->validate(['asunto' => ['required', 'string', 'max:160'], 'mensaje' => ['required', 'string', 'max:2000'],
            'area' => ['nullable', Rule::in(Ticket::AREAS)], 'prioridad' => ['nullable', Rule::in(Ticket::PRIORIDADES)],
            'orden_id' => ['nullable', 'integer']], [], ['area' => 'área', 'orden_id' => 'orden']);
        $t = $this->soporte->abrir($request->user(), $d['asunto'], $d['mensaje'], $d['area'] ?? null, $d['prioridad'] ?? null, $d['orden_id'] ?? null);

        return response()->json(['message' => "Ticket {$t->codigo} creado. Te avisaremos cuando soporte responda.", 'id' => $t->id], 201);
    }

    public function responder(Request $request, int $id): JsonResponse
    {
        $t = $this->soporte->ticket($request->user(), $id);
        $d = $request->validate(['mensaje' => ['required', 'string', 'max:2000']]);
        $this->soporte->responder($t, $request->user(), $d['mensaje']);

        return response()->json(['message' => 'Respuesta enviada.']);
    }

    public function cerrar(Request $request, int $id): JsonResponse
    {
        $this->soporte->cerrar($this->soporte->ticket($request->user(), $id), $request->user());

        return response()->json(['message' => 'Ticket cerrado.']);
    }

    public function paso(Request $request, int $paso): JsonResponse
    {
        abort_if($paso < 1 || $paso > 5, 404);
        $this->soporte->alternarPaso($request->user(), $paso);

        return response()->json(['message' => 'Primeros pasos actualizados.']);
    }

    public function comunicados(): JsonResponse
    {
        return response()->json(['audiencias' => Comunicado::AUDIENCIAS, 'comunicados' => Comunicado::with('autor:id,name')->latest('id')->get()
            ->map(fn ($c) => $c->only('id', 'audiencia', 'titulo', 'mensaje', 'cuentas') + ['fecha' => $c->created_at, 'autor' => $c->autor?->name])]);
    }

    public function comunicar(Request $request): JsonResponse
    {
        $d = $request->validate(['audiencia' => ['required', Rule::in(Comunicado::AUDIENCIAS)], 'titulo' => ['required', 'string', 'max:160'],
            'mensaje' => ['required', 'string', 'max:2000']], [], ['titulo' => 'título']);
        $c = $this->soporte->comunicar($d, $request->user());

        return response()->json(['message' => "Comunicado enviado a {$c->cuentas} cuentas."], 201);
    }
}
