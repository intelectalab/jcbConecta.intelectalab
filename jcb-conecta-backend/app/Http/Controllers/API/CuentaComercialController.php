<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Comprador;
use App\Models\Fabricante;
use App\Models\Orden;
use App\Services\CalificacionService;
use App\Services\CotizacionService;
use App\Services\DocumentoOrdenService;
use App\Services\EstadoCuentaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * Portal de la empresa: Estado de cuenta y Mis proveedores (comprador), Mis clientes (fabricante).
 * Todo se filtra por la empresa del usuario; nunca por un id enviado por el frontend.
 */
class CuentaComercialController extends Controller
{
    public function estadoCuenta(Request $request, EstadoCuentaService $estado): JsonResponse
    {
        return response()->json($estado->de($this->comprador($request)));
    }

    public function estadoCuentaPdf(Request $request, EstadoCuentaService $estado, DocumentoOrdenService $documentos): Response
    {
        return $documentos->estadoCuenta($estado->de($this->comprador($request)));
    }

    /** Fabricantes con los que el comprador ya operó, con sus órdenes para recomprar. */
    public function proveedores(Request $request, CalificacionService $calificaciones): JsonResponse
    {
        $c = $this->comprador($request);
        $ordenes = Orden::where('comprador_id', $c->id)->with(['fabricante.plan:id,nombre', 'producto'])->latest('id')->get();
        $cal = $calificaciones->resumen($ordenes->pluck('fabricante_id')->unique()->all());

        return response()->json($ordenes->groupBy('fabricante_id')->map(function ($l) use ($cal) {
            $f = $l->first()->fabricante;

            return [
                'id' => $f->id, 'razon_social' => $f->razon_social, 'rubro' => $f->rubro, 'plan' => $f->plan?->nombre,
                'calificacion' => $cal[$f->id], 'ordenes' => $l->count(), 'total' => round((float) $l->sum('total_comprador'), 2),
                'detalle' => $l->map(fn (Orden $o) => ['id' => $o->id, 'codigo' => $o->codigo, 'producto' => $o->producto->nombre, 'producto_id' => $o->producto_id, 'cantidad' => $o->cantidad,
                    'precio' => round((float) $o->total_comprador / $o->cantidad, 2), 'puede_recomprar' => $o->producto->esVisible()])->values(),
            ];
        })->values());
    }

    public function recomprar(Request $request, int $orden, CotizacionService $cotizaciones): JsonResponse
    {
        $c = $this->comprador($request);
        $o = Orden::where('comprador_id', $c->id)->find($orden) ?? throw new NotFoundHttpException('La orden no existe.');
        $q = $cotizaciones->recomprar($c, $o, $request->user());

        return response()->json(['message' => "Cotización {$q->codigo} enviada con la misma cantidad.", 'id' => $q->id], 201);
    }

    /** Compradores con los que el fabricante tiene operaciones: órdenes, valor de su mercadería y última orden. */
    public function clientes(Request $request): JsonResponse
    {
        $f = $request->user()->empresa();
        if (! $f instanceof Fabricante) {
            throw new AccessDeniedHttpException('Esta opción es solo para fabricantes.');
        }

        return response()->json(Orden::where('fabricante_id', $f->id)->with('comprador:id,razon_social,ciudad')->get()
            ->groupBy('comprador_id')->map(fn ($l) => [
                'id' => $l->first()->comprador_id, 'razon_social' => $l->first()->comprador->razon_social, 'ciudad' => $l->first()->comprador->ciudad,
                'ordenes' => $l->count(), 'valor' => round((float) $l->sum('valor_mercaderia'), 2),
                'ultima_orden' => $l->max('created_at')->toDateString(),
            ])->sortByDesc('ultima_orden')->values());
    }

    private function comprador(Request $request): Comprador
    {
        $e = $request->user()->empresa();

        return $e instanceof Comprador ? $e : throw new AccessDeniedHttpException('Esta opción es solo para compradores.');
    }
}
