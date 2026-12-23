<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\VerComoService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** V5 (D-29): ver la plataforma como otro usuario (administrador, solo de consulta). */
class VerComoController extends Controller
{
    public function __construct(private readonly VerComoService $verComo) {}

    public function index(Request $request): JsonResponse
    {
        return response()->json(['usuarios' => $this->verComo->usuarios($request->user()), 'minutos' => VerComoService::MINUTOS]);
    }

    public function iniciar(Request $request, User $usuario): JsonResponse
    {
        return response()->json(['token' => $this->verComo->iniciar($request->user(), $usuario, $request)]);
    }

    public function terminar(Request $request): JsonResponse
    {
        $this->verComo->terminar($request->user());

        return response()->json(['message' => 'Volviste a tu cuenta.']);
    }
}
