<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Comprador;
use App\Models\Fabricante;
use App\Models\Muestra;
use App\Services\MuestraService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Muestras: JCB ve todas; comprador y fabricante, las suyas. */
class MuestraController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $lista = $this->visibles($request)->latest('id')->get();

        return response()->json([
            // Indicadores: conteo por estado sobre la misma consulta de la lista.
            'resumen' => collect(Muestra::ESTADOS)->mapWithKeys(fn ($e) => [$e => $lista->where('estado', $e)->count()]),
            'muestras' => $lista->map(fn (Muestra $m) => [
                'id' => $m->id, 'codigo' => $m->codigo, 'estado' => $m->estado, 'guia' => $m->guia,
                'cotizacion' => $m->cotizacion->codigo, 'producto' => $m->cotizacion->producto->nombre, 'producto_id' => $m->cotizacion->producto_id,
                'comprador' => $m->cotizacion->comprador->razon_social, 'comprador_id' => $m->cotizacion->comprador_id, 'fabricante' => $m->cotizacion->fabricante->razon_social, 'fabricante_id' => $m->cotizacion->fabricante_id,
            ]),
        ]);
    }

    public function accion(Request $request, int $id, MuestraService $muestras): JsonResponse
    {
        $m = $this->visibles($request)->find($id) ?? throw new NotFoundHttpException('La muestra no existe.');
        $d = $request->validate(['accion' => ['required', Rule::in(array_keys(Muestra::ACCIONES))], 'guia' => ['nullable', 'string', 'max:120']],
            [], ['guia' => 'courier y guía']);
        $m = $muestras->ejecutar($m, $d['accion'], $request->user(), $d['guia'] ?? null);

        return response()->json(['message' => "Muestra {$m->codigo}: {$m->estado}."]);
    }

    private function visibles(Request $request): Builder
    {
        $e = $request->user()->empresa();

        return Muestra::with(['cotizacion.producto', 'cotizacion.comprador', 'cotizacion.fabricante'])
            ->whereHas('cotizacion', fn ($q) => match (true) {
                $e instanceof Comprador => $q->where('comprador_id', $e->id),
                $e instanceof Fabricante => $q->where('fabricante_id', $e->id),
                default => $q,
            });
    }
}
