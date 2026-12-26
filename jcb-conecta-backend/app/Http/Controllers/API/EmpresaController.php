<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Comprador;
use App\Models\Cotizacion;
use App\Models\Fabricante;
use App\Models\Orden;
use App\Services\CalificacionService;
use App\Services\CotizacionService;
use App\Services\ExpedienteService;
use App\Services\OrdenService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * Ventana de una empresa (D-38): se abre al pulsar su nombre en cualquier pantalla. Reúne lo que el usuario ya puede ver de ella
 * en Cotizaciones y Órdenes. Nunca entrega datos de contacto, documentos ni cuentas.
 */
class EmpresaController extends Controller
{
    public function __construct(
        private readonly CotizacionService $cotizaciones,
        private readonly OrdenService $ordenes,
        private readonly ExpedienteService $expediente,
        private readonly CalificacionService $calificaciones,
    ) {}

    public function show(Request $request, string $tipo, int $id): JsonResponse
    {
        $user = $request->user();
        $propia = $user->empresa();
        $empresa = $tipo === 'comprador' ? Comprador::find($id) : Fabricante::find($id);
        $columna = "{$tipo}_id";
        $cotizaciones = $this->cotizaciones->visiblesPara($user)->where($columna, $id)->latest('id')->get();
        $ordenes = $this->ordenes->visiblesPara($user)->where($columna, $id)->latest('id')->get();

        // Una empresa solo abre a otra con la que ya trató; el comprador, además, a los fabricantes aprobados (ya están en el catálogo).
        $publico = $propia instanceof Comprador && $empresa instanceof Fabricante && $empresa->estado === Fabricante::APROBADO;
        if (! $empresa || ($propia && ! $publico && ! $propia->is($empresa) && $cotizaciones->isEmpty() && $ordenes->isEmpty())) {
            throw new NotFoundHttpException('La empresa no existe o aún no tienes operaciones con ella.');
        }
        $parte = $this->ordenes->parte($user);
        $vigentes = $ordenes->reject(fn (Orden $o) => $o->estaCancelada());

        return response()->json([
            'id' => $empresa->id, 'tipo' => $tipo, 'razon_social' => $empresa->razon_social, 'rubro' => $empresa->rubro,
            // La ciudad del fabricante está protegida para las otras empresas, igual que en el catálogo.
            'ciudad' => $tipo === 'comprador' || ! $propia ? $empresa->ciudad : null,
            'plan' => $empresa->plan?->nombre, 'estado' => $propia ? null : $empresa->estado, 'desde' => $empresa->fecha_alta?->toDateString(),
            'calificacion' => $tipo === 'fabricante' ? $this->calificaciones->de($empresa->id) : null,
            'indicadores' => ['cotizaciones' => $cotizaciones->count(), 'ordenes' => $ordenes->count(),
                'en_curso' => $vigentes->where('hito_actual', '<', 6)->count(),
                'monto' => round($vigentes->sum(fn (Orden $o) => $this->expediente->totalPara($o, $parte)), 2)],
            'ordenes' => $ordenes->take(5)->map(fn (Orden $o) => ['id' => $o->id, 'codigo' => $o->codigo, 'producto' => $o->producto->nombre, 'cantidad' => $o->cantidad,
                'etapa' => $o->etapa(), 'total' => $this->expediente->totalPara($o, $parte)])->values(),
            'cotizaciones' => $cotizaciones->take(5)->map(fn (Cotizacion $q) => ['id' => $q->id, 'codigo' => $q->codigo, 'producto' => $q->producto->nombre,
                'cantidad' => $q->cantidad, 'estado' => $q->estado])->values(),
        ]);
    }
}
