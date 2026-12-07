<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Services\BusquedaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BusquedaController extends Controller
{
    public function index(Request $request, BusquedaService $busqueda): JsonResponse
    {
        $datos = $request->validate(['q' => ['required', 'string', 'min:2', 'max:100']]);

        return response()->json($busqueda->buscar($request->user(), $datos['q']));
    }
}
