<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\ChatHilo;
use App\Models\ChatMensaje;
use App\Models\Cotizacion;
use App\Services\ChatService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Chat protegido del comprador y del fabricante. */
class ChatController extends Controller
{
    public function __construct(private readonly ChatService $chat) {}

    public function index(Request $request): JsonResponse
    {
        $parte = $this->chat->parte($request->user());

        return response()->json($this->chat->hilosDe($request->user())->get()->map(fn (ChatHilo $h) => [
            'id' => $h->id, 'referencia' => $h->referencia,
            'contraparte' => $parte === 'comprador' ? $h->fabricante->razon_social : $h->comprador->razon_social,
            'ultimo' => $this->ultimoVisible($h, $parte), 'fecha' => $h->ultimo_mensaje_at,
        ]));
    }

    /** Abre una conversación general con un fabricante (comprador) o sobre una cotización (ambas partes). */
    public function abrir(Request $request): JsonResponse
    {
        $d = $request->validate(['fabricante_id' => ['required_without:cotizacion_id', 'nullable', 'integer'], 'cotizacion_id' => ['nullable', 'integer']]);
        $cot = isset($d['cotizacion_id']) ? (Cotizacion::find($d['cotizacion_id']) ?? throw new NotFoundHttpException('La cotización no existe.')) : null;
        $h = $this->chat->abrir($request->user(), $d['fabricante_id'] ?? null, $cot);

        return response()->json(['id' => $h->id]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $h = $this->chat->hiloPropio($request->user(), $id);
        $parte = $this->chat->parte($request->user());

        return response()->json([
            'id' => $h->id, 'referencia' => $h->referencia,
            'contraparte' => $parte === 'comprador' ? $h->fabricante->razon_social : $h->comprador->razon_social,
            'mensajes' => $this->chat->mensajes($h, $request->user()),
        ]);
    }

    public function enviar(Request $request, int $id): JsonResponse
    {
        $h = $this->chat->hiloPropio($request->user(), $id);
        $d = $request->validate(['texto' => ['required', 'string', 'max:2000']], [], ['texto' => 'mensaje']);
        $m = $this->chat->enviar($h, $request->user(), trim($d['texto']));

        return response()->json($m->estado === ChatMensaje::PENDIENTE
            ? ['retenido' => true, 'message' => 'Mensaje retenido: contiene '.mb_strtolower($m->motivo).'. Está en revisión y no fue enviado.']
            : ['retenido' => false], 201);
    }

    public function apelar(Request $request, int $id): JsonResponse
    {
        $m = ChatMensaje::find($id) ?? throw new NotFoundHttpException('El mensaje no existe.');
        $this->chat->hiloPropio($request->user(), $m->hilo_id);
        $d = $request->validate(['motivo' => ['required', 'string', 'max:500']], [], ['motivo' => 'motivo de la apelación']);
        $this->chat->apelar($m, $request->user(), $d['motivo']);

        return response()->json(['message' => 'Apelación enviada. JCB la revisará.']);
    }

    private function ultimoVisible(ChatHilo $h, ?string $parte): ?string
    {
        $m = $h->mensajes()->reorder()->latest('id')->get()->first(fn ($m) => $m->emisor === $parte || $m->esVisibleParaContraparte());

        return $m ? ($m->emisor === $parte ? $m->texto : $m->texto_publicado) : null;
    }
}
