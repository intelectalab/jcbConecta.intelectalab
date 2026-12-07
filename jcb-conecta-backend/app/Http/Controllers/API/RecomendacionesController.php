<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Comprador;
use App\Services\CatalogoService;
use App\Services\ConfiguracionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Sistema de recomendaciones (JCB): pesos del algoritmo y vista previa por comprador. */
class RecomendacionesController extends Controller
{
    public function __construct(private readonly ConfiguracionService $config, private readonly CatalogoService $catalogo) {}

    public function index(Request $request): JsonResponse
    {
        $request->validate(['comprador_id' => ['nullable', 'integer']]);
        $compradores = Comprador::where('estado', Comprador::ACTIVO)->orderBy('razon_social')->get(['id', 'razon_social']);
        $elegido = $compradores->firstWhere('id', $request->integer('comprador_id')) ?? $compradores->first();

        return response()->json([
            'pesos' => $this->config->agrupada('recomendaciones'),
            'compradores' => $compradores,
            'comprador_id' => $elegido?->id,
            'vista_previa' => $elegido ? $this->catalogo->recomendados(Comprador::find($elegido->id), 6) : [],
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $datos = $request->validate(['valores' => ['required', 'array', 'min:1']]);
        $permitidas = ['peso_categoria', 'peso_plan', 'peso_calificacion', 'peso_reciente'];
        $this->config->actualizar(array_intersect_key($datos['valores'], array_flip($permitidas)), $request->user()->id);

        return response()->json(['message' => 'Pesos guardados.']);
    }
}
