<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Plan;
use App\Models\Cobro;
use App\Models\Cupon;
use App\Models\TipoCambio;
use App\Services\CobroService;
use App\Services\MembresiaService;
use App\Support\Impuesto;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Membresías (JCB): planes, cobros, cupones y tipo de cambio (F2-5). */
class MembresiaController extends Controller
{
    public function __construct(private readonly MembresiaService $membresias, private readonly CobroService $cobros) {}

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

    /** Cobros de membresía: los pendientes primero; los últimos 300. */
    public function cobros(): JsonResponse
    {
        $cobros = Cobro::where('concepto', Cobro::MEMBRESIA)->with(['empresa', 'plan:id,nombre', 'planActual:id,nombre', 'cupon', 'resueltoPor:id,name'])
            ->orderByRaw('estado = ? desc', [Cobro::PENDIENTE])->latest('id')->limit(300)->get();

        return response()->json([
            'cobros' => $cobros->map(fn (Cobro $c) => $this->cobros->presentar($c)),
            'vigentes' => \App\Models\Comprador::whereNotNull('plan_hasta')->count() + \App\Models\Fabricante::whereNotNull('plan_hasta')->count(),
            'por_vencer' => \App\Models\Comprador::whereBetween('plan_hasta', [today(), today()->addDays(7)])->count()
                + \App\Models\Fabricante::whereBetween('plan_hasta', [today(), today()->addDays(7)])->count(),
        ]);
    }

    public function aprobarCobro(Request $request, Cobro $cobro): JsonResponse
    {
        $this->membresias->aprobar($cobro, $request->user());

        return response()->json(['message' => "Cobro {$cobro->codigo} aprobado: plan aplicado."]);
    }

    public function rechazarCobro(Request $request, Cobro $cobro): JsonResponse
    {
        $datos = $request->validate(['nota' => ['required', 'string', 'max:255']], [], ['nota' => 'motivo']);
        $this->membresias->rechazar($cobro, $datos['nota'], $request->user());

        return response()->json(['message' => "Cobro {$cobro->codigo} rechazado."]);
    }

    // ---------- Cupones (P-46, D-9) ----------

    public function cupones(): JsonResponse
    {
        return response()->json(Cupon::withCount(['usos as usos'])->orderByDesc('activo')->orderBy('codigo')->get()->map(fn (Cupon $c) => [
            'id' => $c->id, 'codigo' => $c->codigo, 'descripcion' => $c->descripcion, 'porcentaje' => (float) $c->porcentaje,
            'desde' => $c->desde?->toDateString(), 'hasta' => $c->hasta?->toDateString(), 'usos_maximos' => $c->usos_maximos,
            'aplica_a' => $c->aplica_a, 'todos_los_cobros' => $c->todos_los_cobros, 'activo' => $c->activo,
            'usos' => $c->usos, 'empresas' => $c->empresasQueLoUsaron(), 'usado' => $c->cobros()->exists(),
        ]));
    }

    public function crearCupon(Request $request): JsonResponse
    {
        return $this->guardarCupon($request, null);
    }

    private function guardarCupon(Request $request, ?Cupon $cupon): JsonResponse
    {
        $request->merge(['codigo' => mb_strtoupper(trim((string) $request->input('codigo')))]);
        $datos = $request->validate([
            'codigo' => ['required', 'string', 'max:30', 'regex:/^[A-Z0-9_-]+$/', Rule::unique('cupones', 'codigo')->ignore($cupon?->id)],
            'descripcion' => ['required', 'string', 'max:160'],
            'porcentaje' => ['required', 'numeric', 'min:1', 'max:100'],
            'desde' => ['nullable', 'date'],
            'hasta' => ['nullable', 'date', 'after_or_equal:desde'],
            'usos_maximos' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'aplica_a' => ['required', Rule::in(['comprador', 'fabricante', 'ambos'])],
            'todos_los_cobros' => ['required', 'boolean'],
            'activo' => ['required', 'boolean'],
        ], ['codigo.regex' => 'El código lleva solo letras, números, guion y guion bajo.'],
            ['porcentaje' => 'descuento', 'usos_maximos' => 'usos máximos', 'aplica_a' => 'a quién aplica']);
        if ($cupon?->cobros()->exists() && ($datos['codigo'] !== $cupon->codigo || (float) $datos['porcentaje'] !== (float) $cupon->porcentaje)) {
            throw ValidationException::withMessages(['codigo' => 'El cupón ya se usó: no se cambian su código ni su descuento. Crea uno nuevo.']);
        }
        $cupon ? $cupon->update($datos) : $cupon = Cupon::create($datos);
        app(\App\Services\BitacoraService::class)->registrar(($cupon->wasRecentlyCreated ? 'Creó' : 'Actualizó')." el cupón {$cupon->codigo}", 'Membresías', $cupon);

        return response()->json(['message' => "Cupón {$cupon->codigo} guardado."], $cupon->wasRecentlyCreated ? 201 : 200);
    }

    public function actualizarCupon(Request $request, Cupon $cupon): JsonResponse
    {
        return $this->guardarCupon($request, $cupon);
    }

    public function eliminarCupon(Cupon $cupon): JsonResponse
    {
        $cupon->delete();
        app(\App\Services\BitacoraService::class)->registrar("Eliminó el cupón {$cupon->codigo}", 'Membresías', $cupon);

        return response()->json(['message' => "Cupón {$cupon->codigo} eliminado. Lo puedes recuperar desde la Papelera."]);
    }

    // ---------- Tipo de cambio (P-44, D-8) ----------

    public function tiposCambio(): JsonResponse
    {
        return response()->json(TipoCambio::with('registradoPor:id,name')->orderByDesc('fecha')->limit(60)->get()->map(fn (TipoCambio $t) => [
            'id' => $t->id, 'fecha' => $t->fecha->toDateString(), 'valor' => (float) $t->valor, 'registrado_por' => $t->registradoPor?->name,
        ]));
    }

    public function registrarTipoCambio(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'fecha' => ['required', 'date', 'before_or_equal:today'],
            'valor' => ['required', 'numeric', 'min:0.5', 'max:100'],
        ], [], ['valor' => 'tipo de cambio']);
        $t = TipoCambio::updateOrCreate(['fecha' => $datos['fecha']], ['valor' => $datos['valor'], 'registrado_por' => $request->user()->id]);
        app(\App\Services\BitacoraService::class)->registrar('Registró el tipo de cambio del '.$t->fecha->format('d/m/Y').": S/ {$t->valor}", 'Membresías', $t);

        return response()->json(['message' => 'Tipo de cambio registrado.']);
    }
}
