<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Plan;
use App\Models\SolicitudPlan;
use App\Services\MembresiaService;
use App\Support\Impuesto;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Membresías (JCB): planes y solicitudes de cambio de plan. */
class MembresiaController extends Controller
{
    public function __construct(private readonly MembresiaService $membresias) {}

    /** Datos del plan. El precio se entrega siempre sin impuesto (regla 7), sin importar cómo se guardó. */
    public static function plan(Plan $p): array
    {
        $sinImpuesto = Impuesto::sinImpuesto($p->precio_mensual, $p->precio_incluye_impuesto);

        return ['precio_sin_impuesto' => $sinImpuesto] + $p->only('id', 'tipo', 'nombre', 'precio_mensual', 'precio_incluye_impuesto', 'moneda', 'limite_cotizaciones_mes',
            'limite_productos', 'video_max_segundos', 'nivel_recomendacion', 'recomendaciones', 'capacidad_mensual', 'descripcion');
    }

    public function planes(): JsonResponse
    {
        return response()->json([
            'comprador' => Plan::deTipo('comprador')->get()->map(fn ($p) => self::plan($p)),
            'fabricante' => Plan::deTipo('fabricante')->get()->map(fn ($p) => self::plan($p)),
        ]);
    }

    public function actualizarPlan(Request $request, Plan $plan): JsonResponse
    {
        $reglasFab = $plan->tipo === 'fabricante';
        $datos = $request->validate([
            'precio_mensual' => ['required', 'numeric', 'min:0', 'max:100000'],
            'precio_incluye_impuesto' => ['required', 'boolean'],
            'descripcion' => ['nullable', 'string', 'max:255'],
            'limite_cotizaciones_mes' => [$reglasFab ? 'prohibited' : 'nullable', 'integer', 'min:1', 'max:100000'],
            'recomendaciones' => [$reglasFab ? 'prohibited' : 'required', 'string', 'max:40'],
            'limite_productos' => [$reglasFab ? 'nullable' : 'prohibited', 'integer', 'min:1', 'max:100000'],
            'video_max_segundos' => [$reglasFab ? 'required' : 'prohibited', 'integer', 'min:0', 'max:3600'],
            'nivel_recomendacion' => [$reglasFab ? 'required' : 'prohibited', 'integer', 'between:1,3'],
            'capacidad_mensual' => [$reglasFab ? 'nullable' : 'prohibited', 'integer', 'min:1', 'max:10000000'],
        ], [], ['precio_mensual' => 'precio mensual', 'limite_cotizaciones_mes' => 'cotizaciones al mes', 'limite_productos' => 'límite de productos',
            'video_max_segundos' => 'duración máxima del video', 'nivel_recomendacion' => 'nivel de recomendación', 'capacidad_mensual' => 'capacidad mensual']);
        $this->membresias->actualizarPlan($plan, $datos, $request->user());

        return response()->json(['message' => "Plan {$plan->nombre} actualizado.", 'plan' => self::plan($plan->fresh())]);
    }

    public function solicitudes(): JsonResponse
    {
        return response()->json(SolicitudPlan::with(['empresa', 'plan:id,nombre', 'planActual:id,nombre'])
            ->orderByRaw('estado = ? desc', [SolicitudPlan::PENDIENTE])->latest('id')->limit(100)->get()
            ->map(fn (SolicitudPlan $s) => [
                'id' => $s->id, 'empresa' => $s->empresa?->razon_social, 'tipo' => $s->empresa_type === 'comprador' ? 'Comprador' : 'Fabricante',
                'plan_actual' => $s->planActual->nombre, 'plan' => $s->plan->nombre, 'estado' => $s->estado,
                'referencia_pago' => $s->referencia_pago, 'nota' => $s->nota, 'fecha' => $s->created_at,
            ]));
    }

    public function aplicar(Request $request, SolicitudPlan $solicitud): JsonResponse
    {
        $datos = $request->validate(['referencia_pago' => ['required', 'string', 'max:120']], [], ['referencia_pago' => 'referencia del pago']);
        $this->membresias->aplicar($solicitud, $datos['referencia_pago'], $request->user());

        return response()->json(['message' => 'Plan aplicado.']);
    }

    public function rechazar(Request $request, SolicitudPlan $solicitud): JsonResponse
    {
        $datos = $request->validate(['nota' => ['nullable', 'string', 'max:255']]);
        $this->membresias->rechazar($solicitud, $datos['nota'] ?? null, $request->user());

        return response()->json(['message' => 'Solicitud rechazada.']);
    }
}
