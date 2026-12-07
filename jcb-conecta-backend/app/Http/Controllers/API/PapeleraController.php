<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Services\PapeleraService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PapeleraController extends Controller
{
    public function __construct(private readonly PapeleraService $papelera) {}

    public function entidades(Request $request): JsonResponse
    {
        return response()->json($this->papelera->entidades($request->user()));
    }

    public function index(Request $request, string $entidad): JsonResponse
    {
        $request->validate(['q' => ['nullable', 'string', 'max:100']]);

        return response()->json($this->papelera->listar($request->user(), $entidad, $request->input('q')));
    }

    public function restaurar(Request $request, string $entidad, int $id): JsonResponse
    {
        $this->papelera->restaurar($request->user(), $entidad, $id);

        return response()->json(['message' => 'Registro restaurado.']);
    }
}
