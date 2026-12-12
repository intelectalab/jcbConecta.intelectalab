<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Comprador;
use App\Models\Fabricante;
use App\Models\Producto;
use App\Services\CalificacionService;
use App\Services\CatalogoService;
use App\Services\ProductoService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Catálogo del comprador, ficha de producto, favoritos, recomendados y fabricantes verificados. */
class CatalogoController extends Controller
{
    public function __construct(private readonly CatalogoService $catalogo, private readonly ProductoService $productos, private readonly CalificacionService $calificaciones) {}

    public function index(Request $request): JsonResponse
    {
        $filtros = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'categoria_id' => ['nullable', 'integer'],
            'fabricante_id' => ['nullable', 'integer'],
            'precio_max' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'solo_favoritos' => ['nullable', 'boolean'],
            'orden' => ['nullable', Rule::in(['recomendados', 'precio_asc', 'precio_desc'])],
        ]);

        return response()->json(['productos' => $this->catalogo->buscar($this->comprador($request), $filtros)] + $this->catalogo->opcionesFiltro()
            + ['publicidad' => app(\App\Services\PublicidadService::class)->catalogo(isset($filtros['categoria_id']) ? (int) $filtros['categoria_id'] : null)]);
    }

    /** Ficha del producto. Disponible para quien puede ver el producto (comprador, fabricante dueño o JCB). */
    public function show(Request $request, Producto $producto): JsonResponse
    {
        $user = $request->user();
        if (! $this->catalogo->puedeVer($user, $producto)) {
            throw new NotFoundHttpException('El producto no existe o no está publicado.');
        }
        $comprador = $user->empresa() instanceof Comprador ? $user->empresa() : null;
        if ($comprador) {
            $this->catalogo->registrarVista($producto, $comprador);
        }

        return response()->json($this->catalogo->ficha($producto, $comprador) + ['es_propio' => $this->productos->esDe($user, $producto)]);
    }

    public function alternarFavorito(Request $request, Producto $producto): JsonResponse
    {
        $c = $this->comprador($request);
        if (! $producto->esVisible()) {
            throw new NotFoundHttpException('El producto no existe o no está publicado.');
        }
        $agregado = ! empty($c->favoritos()->toggle($producto->id)['attached']);

        return response()->json(['favorito' => $agregado, 'message' => $agregado ? 'Añadido a favoritos' : 'Quitado de favoritos']);
    }

    public function favoritos(Request $request): JsonResponse
    {
        $c = $this->comprador($request);
        $ids = $c->favoritos()->pluck('productos.id')->all();

        return response()->json($this->catalogo->visibles()->whereIn('productos.id', $ids)->get()
            ->map(fn ($p) => $this->catalogo->tarjeta($p, $ids)));
    }

    public function recomendados(Request $request): JsonResponse
    {
        return response()->json($this->catalogo->recomendados($this->comprador($request)));
    }

    public function fabricantes(Request $request): JsonResponse
    {
        $this->comprador($request);

        $lista = Fabricante::where('estado', Fabricante::APROBADO)->with('plan:id,nombre')
            ->withCount(['productos as productos_publicados' => fn ($q) => $q->where('estado', Producto::PUBLICADO)])
            ->orderBy('razon_social')->get();
        $cal = $this->calificaciones->resumen($lista->pluck('id')->all());

        return response()->json($lista->map(fn (Fabricante $f) => ['id' => $f->id, 'razon_social' => $f->razon_social, 'rubro' => $f->rubro,
            'plan' => $f->plan->nombre, 'productos_publicados' => $f->productos_publicados, 'calificacion' => $cal[$f->id]]));
    }

    /** Perfil público del fabricante: sin dirección ni contacto directo. */
    public function fabricante(Request $request, Fabricante $fabricante): JsonResponse
    {
        $c = $this->comprador($request);
        if ($fabricante->estado !== Fabricante::APROBADO) {
            throw new NotFoundHttpException('El fabricante no existe.');
        }
        $ids = $c->favoritos()->pluck('productos.id')->all();

        return response()->json([
            'id' => $fabricante->id, 'razon_social' => $fabricante->razon_social, 'rubro' => $fabricante->rubro,
            'plan' => $fabricante->plan->nombre, 'miembro_desde' => $fabricante->fecha_alta?->toDateString(),
            'calificacion' => $this->calificaciones->de($fabricante->id), 'opiniones' => $this->calificaciones->opiniones($fabricante->id),
            'productos' => $this->catalogo->visibles()->where('fabricante_id', $fabricante->id)->get()->map(fn ($p) => $this->catalogo->tarjeta($p, $ids)),
        ]);
    }

    private function comprador(Request $request): Comprador
    {
        $e = $request->user()->empresa();

        return $e instanceof Comprador ? $e : throw new AccessDeniedHttpException('Esta opción es solo para compradores.');
    }
}
