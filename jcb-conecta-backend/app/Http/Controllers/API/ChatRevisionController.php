<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\ChatApelacion;
use App\Models\ChatHilo;
use App\Models\ChatMensaje;
use App\Services\BitacoraService;
use App\Services\ChatService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Chat · revisión (JCB): mensajes retenidos, apelaciones y supervisión de conversaciones (solo lectura). */
class ChatRevisionController extends Controller
{
    public function __construct(private readonly ChatService $chat, private readonly BitacoraService $bitacora) {}

    public function index(): JsonResponse
    {
        $retenidos = ChatMensaje::with(['hilo.comprador:id,razon_social', 'hilo.fabricante:id,razon_social', 'apelacion'])
            ->whereNotNull('motivo')->orderByRaw('estado = ? desc', [ChatMensaje::PENDIENTE])->latest('id')->limit(100)->get();

        return response()->json([
            'retenidos' => $retenidos->map(fn (ChatMensaje $m) => [
                'id' => $m->id, 'emisor' => $m->emisor === 'comprador' ? 'Comprador' : 'Fabricante',
                'empresa' => $m->emisor === 'comprador' ? $m->hilo->comprador->razon_social : $m->hilo->fabricante->razon_social,
                'referencia' => $m->hilo->referencia, 'motivo' => $m->motivo, 'texto' => $m->texto, 'estado' => $m->estado,
                'fecha' => $m->created_at, 'apelacion' => $m->apelacion?->only('id', 'motivo', 'estado'),
            ]),
            'apelaciones' => ChatApelacion::with('mensaje.hilo')->latest('id')->limit(100)->get()->map(fn (ChatApelacion $a) => [
                'id' => $a->id, 'estado' => $a->estado, 'motivo' => $a->motivo, 'texto' => $a->mensaje->texto,
                'emisor' => $a->mensaje->emisor === 'comprador' ? 'Comprador' : 'Fabricante', 'referencia' => $a->mensaje->hilo->referencia,
                'motivo_retencion' => $a->mensaje->motivo,
            ]),
            'conversaciones' => ChatHilo::with(['comprador:id,razon_social', 'fabricante:id,razon_social'])->withCount('mensajes')
                ->orderByDesc('ultimo_mensaje_at')->limit(100)->get()->map(fn (ChatHilo $h) => [
                    'id' => $h->id, 'comprador' => $h->comprador->razon_social, 'comprador_id' => $h->comprador_id, 'fabricante' => $h->fabricante->razon_social, 'fabricante_id' => $h->fabricante_id,
                    'referencia' => $h->referencia, 'mensajes' => $h->mensajes_count,
                ]),
        ]);
    }

    public function hilo(Request $request, int $id): JsonResponse
    {
        $h = ChatHilo::with(['comprador:id,razon_social', 'fabricante:id,razon_social'])->findOrFail($id);
        // E30: la política de privacidad limita la lectura a la revisión; cada lectura queda en la bitácora.
        $this->bitacora->registrar("Revisó la conversación {$h->comprador->razon_social} · {$h->fabricante->razon_social}".($h->referencia ? " ({$h->referencia})" : ''), 'Chat', $h, $request->user());

        return response()->json(['id' => $h->id, 'referencia' => $h->referencia, 'comprador' => $h->comprador->razon_social, 'comprador_id' => $h->comprador_id,
            'fabricante' => $h->fabricante->razon_social, 'fabricante_id' => $h->fabricante_id, 'mensajes' => $this->chat->mensajes($h, $request->user())]);
    }

    public function revisar(Request $request, int $id): JsonResponse
    {
        $d = $request->validate(['aprobar' => ['required', 'boolean']]);
        $this->chat->revisar(ChatMensaje::findOrFail($id), (bool) $d['aprobar'], $request->user());

        return response()->json(['message' => $d['aprobar'] ? 'Mensaje publicado con datos ocultos.' : 'Mensaje bloqueado.']);
    }

    public function apelacion(Request $request, int $id): JsonResponse
    {
        $d = $request->validate(['aceptar' => ['required', 'boolean']]);
        $this->chat->resolverApelacion(ChatApelacion::findOrFail($id), (bool) $d['aceptar'], $request->user());

        return response()->json(['message' => $d['aceptar'] ? 'Apelación aceptada: el mensaje se publica con los datos ocultos.' : 'Apelación rechazada.']);
    }
}
