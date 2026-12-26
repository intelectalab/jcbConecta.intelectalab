<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\CarritoItem;
use App\Models\Comprador;
use App\Models\Cotizacion;
use App\Models\Producto;
use App\Services\CarritoService;
use App\Services\CotizacionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Mi carrito (D-35, V7): lo comparten los usuarios de la misma empresa compradora. */
class CarritoController extends Controller
{
    public function __construct(private readonly CarritoService $carrito) {}

    public function index(Request $request): JsonResponse
    {
        return response()->json($this->carrito->presentar($this->comprador($request)));
    }

    public function store(Request $request): JsonResponse
    {
        $c = $this->comprador($request);
        $d = $request->validate(['producto_id' => ['required', 'integer']] + $this->reglas(true));
        $i = $this->carrito->agregar($c, $this->producto($d['producto_id']), $d, $request->user());

        return response()->json(['message' => $i->wasRecentlyCreated ? 'Producto agregado al carrito.' : 'Actualizamos este producto en tu carrito.', 'id' => $i->id,
            'cantidad_items' => CarritoItem::where('comprador_id', $c->id)->count()], $i->wasRecentlyCreated ? 201 : 200);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $c = $this->comprador($request);
        $i = $this->item($c, $id);
        $d = $request->validate($this->reglas(false));
        $this->carrito->agregar($c, $i->producto, $d + ['cantidad' => $i->cantidad, 'variantes' => array_key_exists('cantidad', $d) ? [] : ($i->variantes ?? []),
            'indicaciones' => $i->indicaciones, 'solicita_muestra' => $i->solicita_muestra], $request->user());

        return response()->json(['message' => 'Carrito actualizado.']);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->item($this->comprador($request), $id)->delete();

        return response()->json(['message' => 'Producto quitado del carrito.']);
    }

    public function enviar(Request $request): JsonResponse
    {
        $c = $this->comprador($request);
        $d = $request->validate([
            'items' => ['nullable', 'array', 'min:1', 'max:'.CarritoService::MAXIMO],
            'items.*' => ['integer'],
            'incoterm' => ['nullable', Rule::in(Cotizacion::INCOTERMS)],
            'fecha_requerida' => ['nullable', 'date', 'after_or_equal:today'],
            'especificaciones' => ['nullable', 'string', 'max:2000'],
        ], ['fecha_requerida.after_or_equal' => 'La fecha requerida no puede ser anterior a hoy.'], ['fecha_requerida' => 'fecha requerida']);
        $q = $this->carrito->enviar($c, $d['items'] ?? null, collect($d)->except('items')->all(), $request->user());

        return response()->json(['message' => $q->count() === 1 ? "Cotización {$q->first()->codigo} enviada al fabricante." : "Enviamos {$q->count()} cotizaciones, una por producto.",
            'cotizaciones' => $q->map->only('id', 'codigo')->values()], 201);
    }

    private function reglas(bool $nuevo): array
    {
        return [
            'cantidad' => [$nuevo ? 'required_without:variantes' : 'sometimes', 'nullable', 'integer', 'min:1', 'max:'.CotizacionService::CANTIDAD_MAXIMA],
            'indicaciones' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'solicita_muestra' => ['sometimes', 'nullable', 'boolean'],
            'variantes' => ['sometimes', 'nullable', 'array', 'max:200'],
            'variantes.*.color' => ['required', 'string', 'max:40'],
            'variantes.*.talla' => ['required', 'string', 'max:20'],
            'variantes.*.cantidad' => ['required', 'integer', 'min:0', 'max:'.CotizacionService::CANTIDAD_MAXIMA],
        ];
    }

    private function producto(int $id): Producto
    {
        return Producto::find($id) ?? throw new NotFoundHttpException('El producto no existe.');
    }

    private function item(Comprador $c, int $id): CarritoItem
    {
        return CarritoItem::where('comprador_id', $c->id)->with('producto')->find($id) ?? throw new NotFoundHttpException('Ese producto ya no está en tu carrito.');
    }

    private function comprador(Request $request): Comprador
    {
        $e = $request->user()->empresa();

        return $e instanceof Comprador ? $e : throw new AccessDeniedHttpException('El carrito es solo para compradores.');
    }
}
