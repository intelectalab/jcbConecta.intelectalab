<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Comprador;
use App\Models\Fabricante;
use App\Services\ContadoresService;
use App\Services\PanelService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/** Centro de control y Reportes (JCB), Inicio (comprador y fabricante) y contadores del menú. */
class PanelController extends Controller
{
    public function __construct(private readonly PanelService $paneles) {}

    public function centroControl(): JsonResponse
    {
        return response()->json($this->paneles->centroControl());
    }

    public function reportes(Request $request): JsonResponse
    {
        $d = $request->validate(['desde' => ['nullable', 'date'], 'hasta' => ['nullable', 'date', 'after_or_equal:desde']],
            ['hasta.after_or_equal' => 'La fecha final no puede ser anterior a la inicial.']);

        return response()->json($this->paneles->reportes($d['desde'] ?? null, $d['hasta'] ?? null));
    }

    public function inicio(Request $request): JsonResponse
    {
        $e = $request->user()->empresa();

        return response()->json(match (true) {
            $e instanceof Comprador => ['tipo' => 'comprador'] + $this->paneles->inicioComprador($e),
            $e instanceof Fabricante => ['tipo' => 'fabricante'] + $this->paneles->inicioFabricante($e),
            default => throw new AccessDeniedHttpException('El inicio es para compradores y fabricantes.'),
        });
    }

    public function contadores(Request $request, ContadoresService $contadores): JsonResponse
    {
        return response()->json($contadores->para($request->user()));
    }
}
