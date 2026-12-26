<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Comprador;
use App\Models\Fabricante;
use App\Models\Plan;
use App\Models\TipoCambio;
use App\Services\DocumentoService;
use App\Services\EnlacePagoService;
use App\Services\MembresiaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/** Enlace para pagar la membresía fuera de la plataforma (D-37, V10): lo genera JCB o la propia empresa. */
class EnlacePagoController extends Controller
{
    public function __construct(private readonly EnlacePagoService $enlaces, private readonly MembresiaService $membresias) {}

    /** Desde Membresías (JCB). */
    public function crear(Request $request): JsonResponse
    {
        $d = $request->validate(['tipo' => ['required', Rule::in(['comprador', 'fabricante'])], 'empresa_id' => ['required', 'integer']] + $this->reglas());

        return $this->responder($d['tipo'] === 'comprador' ? Comprador::findOrFail($d['empresa_id']) : Fabricante::findOrFail($d['empresa_id']), $d, $request);
    }

    /** Empresas a las que JCB puede mandar el enlace, con su plan y vencimiento. */
    public function empresas(): JsonResponse
    {
        $fila = fn ($e) => ['id' => $e->id, 'tipo' => $e->tipoEmpresa(), 'razon_social' => $e->razon_social, 'plan_id' => $this->membresias->planPagado($e),
            'plan' => $e->plan->nombre, 'plan_hasta' => $e->plan_hasta?->toDateString()];

        return response()->json(Comprador::where('estado', Comprador::ACTIVO)->with('plan')->get()->map($fila)
            ->concat(Fabricante::where('estado', Fabricante::APROBADO)->with('plan')->get()->map($fila))->sortBy('razon_social')->values());
    }

    /** Desde Mi membresía: para que pague otra persona de la empresa o su contador. */
    public function propio(Request $request): JsonResponse
    {
        $e = $request->user()->empresa() ?? throw new AccessDeniedHttpException('Esta opción es solo para cuentas de empresa.');

        return $this->responder($e, $request->validate($this->reglas()), $request);
    }

    private function reglas(): array
    {
        return ['plan_id' => ['required', 'integer', 'exists:planes,id'], 'meses' => ['required', 'integer', Rule::in(MembresiaService::MESES)]];
    }

    private function responder(Comprador|Fabricante $e, array $d, Request $request): JsonResponse
    {
        $l = $this->enlaces->crear($e, Plan::findOrFail($d['plan_id']), (int) $d['meses'], $request->user());

        return response()->json(['message' => 'Enlace de pago listo. Vence el '.$l['expira_at']->format('d/m/Y').'.', 'url' => $l['url'], 'expira_at' => $l['expira_at']], 201);
    }

    // ---------- Página pública ----------

    public function show(string $token): JsonResponse
    {
        $l = $this->enlaces->vigente($token);
        $monto = fn (string $moneda) => $this->membresias->calcular($l->empresa, $l->plan, $l->meses, $moneda, null);
        $tc = TipoCambio::vigente();

        return response()->json(['empresa' => $l->empresa->razon_social, 'plan' => $l->plan->nombre, 'meses' => $l->meses, 'expira_at' => $l->expira_at,
            'montos' => ['USD' => $monto('USD')] + ($tc ? ['PEN' => $monto('PEN')] : []), 'pago' => config('membresias.datos_pago')]);
    }

    public function pagar(Request $request, string $token): JsonResponse
    {
        $this->enlaces->vigente($token);
        $d = $request->validate([
            'moneda' => ['required', Rule::in(['USD', 'PEN'])],
            'referencia' => ['required', 'string', 'max:120'],
            'fecha_pago' => ['nullable', 'date', 'before_or_equal:today'],
            'comprobante' => ['required', ...DocumentoService::reglasArchivo()],
        ], [], ['referencia' => 'número de operación', 'fecha_pago' => 'fecha del pago', 'comprobante' => 'voucher']);
        $c = $this->enlaces->pagar($token, $d, $request->file('comprobante'));

        return response()->json(['message' => "Recibimos tu pago {$c->codigo}. JCB lo verificará y activará el plan.", 'codigo' => $c->codigo], 201);
    }
}
