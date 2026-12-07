<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Services\ConfiguracionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ConfiguracionController extends Controller
{
    public function __construct(private readonly ConfiguracionService $configuracion) {}

    public function index(): JsonResponse
    {
        return response()->json($this->configuracion->agrupada());
    }

    public function update(Request $request): JsonResponse
    {
        $datos = $request->validate(['valores' => ['required', 'array', 'min:1']]);
        $this->configuracion->actualizar($datos['valores'], $request->user()->id);

        return response()->json(['message' => 'Configuración guardada.', 'grupos' => $this->configuracion->agrupada()]);
    }
}
