<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Services\ExportacionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Seguimiento de exportación del comprador (F2-4): dónde está su mercadería, tramo por tramo. */
class SeguimientoController extends Controller
{
    public function index(Request $request, ExportacionService $exportacion): JsonResponse
    {
        return response()->json(['ordenes' => $exportacion->seguimiento($request->user())]);
    }
}
