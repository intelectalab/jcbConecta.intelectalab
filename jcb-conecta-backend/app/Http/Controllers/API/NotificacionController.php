<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Dispositivo;
use App\Services\NotificacionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class NotificacionController extends Controller
{
    public function __construct(private readonly NotificacionService $notificaciones) {}

    public function index(Request $request): JsonResponse
    {
        return response()->json($this->notificaciones->bandeja($request->user()));
    }

    public function leerTodas(Request $request): JsonResponse
    {
        $this->notificaciones->marcarTodasLeidas($request->user());

        return response()->json(['message' => 'Notificaciones marcadas como leídas.']);
    }

    /**
     * APP-7: la app registra el teléfono para recibir avisos push. El dispositivo queda ligado a la sesión actual:
     * al cerrarla (o al eliminar la cuenta) se borra y deja de recibir avisos. Si el token ya era de otro usuario
     * (otra cuenta en el mismo teléfono), pasa al usuario actual.
     */
    public function registrarDispositivo(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'token_push' => ['required', 'string', 'max:255'],
            'plataforma' => ['required', Rule::in(['android', 'ios'])],
        ]);
        Dispositivo::updateOrCreate(['token_push' => $datos['token_push']], [
            'user_id' => $request->user()->id,
            'token_acceso_id' => $request->user()->currentAccessToken()->id,
            'plataforma' => $datos['plataforma'],
        ]);

        return response()->json(['message' => 'Notificaciones activadas en este teléfono.']);
    }
}
