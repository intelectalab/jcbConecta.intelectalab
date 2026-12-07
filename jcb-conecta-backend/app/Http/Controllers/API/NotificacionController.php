<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Services\NotificacionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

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
}
