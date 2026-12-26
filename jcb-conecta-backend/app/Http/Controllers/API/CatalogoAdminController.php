<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Producto;
use App\Services\CatalogoService;
use App\Services\MediaService;
use App\Services\ProductoService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Catálogo y videos (JCB): moderación de productos antes de publicarlos. */
class CatalogoAdminController extends Controller
{
    public function __construct(private readonly CatalogoService $catalogo, private readonly ProductoService $productos, private readonly MediaService $media) {}

    public function index(): JsonResponse
    {
        $tasa = $this->catalogo->tasa();
        $fila = fn (Producto $p) => [
            'id' => $p->id, 'nombre' => $p->nombre, 'categoria' => $p->categoria->nombre, 'fabricante' => $p->fabricante->razon_social, 'fabricante_id' => $p->fabricante_id,
            'precio' => $p->precioSinImpuesto($tasa), 'pedido_minimo' => $p->pedido_minimo, 'video_segundos' => $p->video_duracion_segundos,
            'estado' => $p->estado, 'imagen' => ($i = $p->imagenes->first()) ? $this->media->urlImagen($i) : null,
        ];
        $todos = Producto::with(['categoria', 'fabricante', 'imagenes'])->latest('id')->get();

        return response()->json([
            'pendientes' => $todos->where('estado', Producto::EN_REVISION)->values()->map($fila),
            'productos' => $todos->map($fila),
        ]);
    }

    public function show(Producto $producto): JsonResponse
    {
        return response()->json($this->catalogo->ficha($producto, null));
    }

    public function moderar(Request $request, Producto $producto): JsonResponse
    {
        $datos = $request->validate(['decision' => ['required', Rule::in(['publicar', 'rechazar'])], 'motivo' => ['nullable', 'string', 'max:255']]);
        $this->productos->moderar($producto, $datos['decision'] === 'publicar', $datos['motivo'] ?? null);

        return response()->json(['message' => $datos['decision'] === 'publicar' ? 'Producto publicado.' : 'Producto rechazado.']);
    }
}
