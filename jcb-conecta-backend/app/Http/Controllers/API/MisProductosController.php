<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Categoria;
use App\Models\Fabricante;
use App\Models\Producto;
use App\Services\CatalogoService;
use App\Services\MediaService;
use App\Services\ProductoService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Mis productos (fabricante). Siempre sobre los productos de la empresa del usuario. */
class MisProductosController extends Controller
{
    public function __construct(
        private readonly ProductoService $productos,
        private readonly CatalogoService $catalogo,
        private readonly MediaService $media,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $f = $this->fabricante($request);
        $tasa = $this->catalogo->tasa();

        return response()->json([
            'uso' => $this->productos->usoPlan($f),
            'categorias' => Categoria::where('activa', true)->orderBy('orden')->get(['id', 'nombre']),
            'productos' => $f->productos()->with(['categoria', 'imagenes'])->latest('id')->get()->map(fn (Producto $p) => [
                'id' => $p->id, 'nombre' => $p->nombre, 'categoria' => $p->categoria->nombre, 'precio' => $p->precioSinImpuesto($tasa),
                'pedido_minimo' => $p->pedido_minimo, 'video_segundos' => $p->video_duracion_segundos, 'estado' => $p->estado,
                'motivo_rechazo' => $p->motivo_rechazo,
                'imagen' => ($i = $p->imagenes->first()) ? $this->media->urlImagen($i) : null,
            ]),
        ]);
    }

    /** Datos para el formulario de edición. */
    public function show(Request $request, int $id): JsonResponse
    {
        $p = $this->propio($request, $id)->load(['imagenes', 'variantes']);

        return response()->json($p->only('id', 'nombre', 'categoria_id', 'precio_unitario', 'precio_incluye_impuesto', 'pedido_minimo', 'tallas',
            'composicion', 'gramaje', 'tejido', 'cuidado', 'capacidad_mensual', 'dias_produccion', 'estado', 'motivo_rechazo', 'video_duracion_segundos') + [
                'imagenes' => $p->imagenes->map(fn ($i) => ['id' => $i->id, 'url' => $this->media->urlImagen($i)]),
                'video' => $this->media->urlVideo($p),
                'variantes' => $p->variantes->map->only('color', 'talla', 'stock'),
            ]);
    }

    public function store(Request $request): JsonResponse
    {
        $f = $this->fabricante($request);
        $datos = $request->validate($this->reglas(true), $this->mensajes(), $this->atributos());
        $this->productos->crear($f, $datos, $request->file('imagenes', []), $request->file('video'), $datos['video_duracion_segundos'] ?? null);

        return response()->json(['message' => 'Producto enviado a revisión de JCB.'], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $p = $this->propio($request, $id);
        $datos = $request->validate($this->reglas(false), $this->mensajes(), $this->atributos());
        $p = $this->productos->actualizar($p, $datos, $request->file('imagenes', []), $datos['quitar_imagenes'] ?? [],
            $request->file('video'), $datos['video_duracion_segundos'] ?? null, (bool) ($datos['quitar_video'] ?? false));

        return response()->json(['message' => $p->estado === Producto::EN_REVISION ? 'Producto actualizado y enviado a revisión.' : 'Producto actualizado.']);
    }

    public function pausa(Request $request, int $id): JsonResponse
    {
        $p = $this->productos->alternarPausa($this->propio($request, $id));

        return response()->json(['message' => $p->estado === Producto::PAUSADO ? 'Producto pausado.' : 'Producto reactivado: vuelve a revisión de JCB.', 'estado' => $p->estado]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->productos->eliminar($this->propio($request, $id));

        return response()->json(['message' => 'Producto eliminado. Puede restaurarse desde la papelera de JCB.']);
    }

    private function reglas(bool $nuevo): array
    {
        return [
            'nombre' => ['required', 'string', 'max:160'],
            'categoria_id' => ['required', 'integer', Rule::exists('categorias', 'id')->where('activa', true)],
            'precio_unitario' => ['required', 'numeric', 'gt:0', 'max:100000'],
            'precio_incluye_impuesto' => ['required', 'boolean'],
            'pedido_minimo' => ['required', 'integer', 'min:1', 'max:1000000'],
            'tallas' => ['nullable', 'string', 'max:60'],
            'composicion' => ['nullable', 'string', 'max:160'],
            'gramaje' => ['nullable', 'string', 'max:60'],
            'tejido' => ['nullable', 'string', 'max:80'],
            'cuidado' => ['nullable', 'string', 'max:160'],
            'capacidad_mensual' => ['nullable', 'integer', 'min:1', 'max:10000000'],
            'dias_produccion' => ['nullable', 'integer', 'min:1', 'max:365'],
            'imagenes' => ['nullable', 'array', 'max:'.Producto::MAX_IMAGENES],
            'imagenes.*' => MediaService::reglasImagen(),
            'quitar_imagenes' => [$nuevo ? 'prohibited' : 'nullable', 'array'],
            'quitar_imagenes.*' => ['integer'],
            'video' => ['nullable', ...MediaService::reglasVideo()],
            'video_duracion_segundos' => ['nullable', 'integer', 'min:0', 'max:86400'], // referencial: el servidor mide la duración (Q2)
            'quitar_video' => [$nuevo ? 'prohibited' : 'nullable', 'boolean'],
            'variantes' => ['nullable', 'array', 'max:200'],
            'variantes.*.color' => ['required', 'string', 'max:40'],
            'variantes.*.talla' => ['required', 'string', 'max:20'],
            'variantes.*.stock' => ['required', 'integer', 'min:0', 'max:10000000'],
        ];
    }

    private function mensajes(): array
    {
        return ['precio_unitario.gt' => 'El precio debe ser mayor que cero.', 'imagenes.max' => 'Puedes subir hasta 4 fotos.'];
    }

    private function atributos(): array
    {
        return ['categoria_id' => 'categoría', 'precio_unitario' => 'precio por unidad', 'pedido_minimo' => 'pedido mínimo',
            'imagenes.*' => 'foto', 'video_duracion_segundos' => 'duración del video', 'capacidad_mensual' => 'capacidad mensual',
            'dias_produccion' => 'días de producción', 'variantes.*.stock' => 'stock', 'composicion' => 'composición'];
    }

    private function fabricante(Request $request): Fabricante
    {
        $e = $request->user()->empresa();

        return $e instanceof Fabricante ? $e : throw new AccessDeniedHttpException('Esta opción es solo para fabricantes.');
    }

    private function propio(Request $request, int $id): Producto
    {
        return $this->fabricante($request)->productos()->find($id) ?? throw new NotFoundHttpException('El producto no existe.');
    }
}
