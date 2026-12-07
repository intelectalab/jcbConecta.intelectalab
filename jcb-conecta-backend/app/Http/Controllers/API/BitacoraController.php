<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Services\BitacoraService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BitacoraController extends Controller
{
    public function index(Request $request, BitacoraService $bitacora): JsonResponse
    {
        $request->validate(['q' => ['nullable', 'string', 'max:100'], 'por_pagina' => ['nullable', 'integer', 'min:10', 'max:100']]);

        return response()->json(
            $bitacora->consulta($request->input('q'))
                ->paginate($request->integer('por_pagina', 25), ['id', 'fecha', 'usuario', 'accion', 'modulo'])
        );
    }
}
