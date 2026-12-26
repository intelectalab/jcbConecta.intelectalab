<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Comprador;
use App\Models\DireccionEntrega;
use App\Models\EvaluacionCriterio;
use App\Models\Fabricante;
use App\Models\Plan;
use App\Models\TipoDocumento;
use App\Services\BitacoraService;
use App\Services\DocumentoService;
use App\Services\MembresiaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/**
 * Portal de la empresa del usuario (comprador o fabricante).
 * Todo se filtra por la empresa del usuario autenticado: nunca se acepta un id de empresa del frontend.
 */
class MiEmpresaController extends Controller
{
    public function __construct(
        private readonly DocumentoService $documentos,
        private readonly BitacoraService $bitacora,
        private readonly MembresiaService $membresias,
        private readonly \App\Services\CobroService $cobrosSvc,
    ) {}

    public function show(Request $request): JsonResponse
    {
        $e = $this->empresa($request);
        $comun = ['tipo' => $e->tipoEmpresa(), 'razon_social' => $e->razon_social, 'contacto' => $e->contacto, 'contacto_cargo' => $e->contacto_cargo, 'correo' => $e->correo,
            'telefono' => $e->telefono, 'ciudad' => $e->ciudad, 'estado' => $e->estado, 'fecha_alta' => $e->fecha_alta?->toDateString(),
            'plan' => MembresiaController::plan($e->plan)];

        $propio = $e instanceof Fabricante
            ? ['identificador' => $e->ruc, 'etiqueta_identificador' => 'RUC', 'rubro' => $e->rubro, 'punto_produccion' => $e->punto_produccion, 'cuenta' => $e->only(Fabricante::CUENTA)]
            : ['identificador' => $e->rif, 'etiqueta_identificador' => 'RIF', 'pais' => $e->pais];

        return response()->json($comun + $propio + ['documentos' => $this->documentos->expediente($e)]);
    }

    public function update(Request $request): JsonResponse
    {
        $e = $this->empresa($request);
        $datos = $request->validate([
            'contacto' => ['required', 'string', 'max:120'],
            'contacto_cargo' => ['nullable', 'string', 'max:80'],
            'telefono' => RegistroController::reglasTelefono(false),
            'correo' => ['nullable', 'email', 'max:160'],
            'ciudad' => ['required', 'string', 'max:80'],
            'punto_produccion' => [$e instanceof Fabricante ? 'required' : 'prohibited', 'string', 'max:200'],
            ...($e instanceof Fabricante ? RegistroController::reglasCuenta() : []),
        ], ['telefono.regex' => RegistroController::MENSAJE_TELEFONO] + RegistroController::MENSAJES_CUENTA, ['contacto' => 'persona de contacto', 'telefono' => 'teléfono', 'punto_produccion' => 'punto de producción', 'contacto_cargo' => 'cargo'] + RegistroController::NOMBRES_CUENTA);
        $e->fill($datos);
        $cambioCuenta = $e instanceof Fabricante && $e->isDirty(Fabricante::CUENTA);
        $e->save();
        $this->bitacora->registrar("Actualizó los datos de «{$e->razon_social}»", 'Mi cuenta', $e);
        if ($cambioCuenta) {
            // D-26: un cambio de cuenta puede ser un fraude: queda en la bitácora y se avisa a quien paga.
            $this->bitacora->registrar("Cambió la cuenta bancaria de «{$e->razon_social}»", 'Mi cuenta', $e);
            app(\App\Services\NotificacionService::class)->aModulo('pagos_fabricante',
                "{$e->razon_social} cambió su cuenta bancaria. Confírmala antes del próximo pago.", '/pagos-fabricante');
        }

        return response()->json(['message' => 'Datos guardados.']);
    }

    public function subirDocumento(Request $request): JsonResponse
    {
        $e = $this->empresa($request);
        $datos = $request->validate([
            'tipo' => ['required', Rule::exists('tipos_documento', 'clave')->where('aplica_a', $e->tipoEmpresa())],
            'archivo' => array_merge(['required'], DocumentoService::reglasArchivo()),
        ], [], ['tipo' => 'tipo de documento']);
        $this->documentos->guardar($e, TipoDocumento::where('clave', $datos['tipo'])->firstOrFail(), $request->file('archivo'));

        return response()->json(['message' => 'Documento enviado a revisión.'], 201);
    }

    /** Mi verificación (fabricante): documentos y evaluación de JCB. */
    public function verificacion(Request $request): JsonResponse
    {
        $f = $this->empresa($request);
        if (! $f instanceof Fabricante) {
            throw new AccessDeniedHttpException;
        }
        $puntajes = $f->evaluaciones()->pluck('puntaje', 'criterio_id');

        return response()->json([
            'estado' => $f->estado,
            'documentos' => $this->documentos->expediente($f),
            'documentos_verificados' => $f->documentosVerificados(),
            'criterios' => EvaluacionCriterio::orderBy('orden')->get()->map(fn ($c) => ['nombre' => $c->nombre, 'puntaje' => $puntajes[$c->id] ?? null]),
        ]);
    }

    public function direcciones(Request $request): JsonResponse
    {
        return response()->json($this->comprador($request)->direcciones()->orderByDesc('principal')->orderBy('nombre')
            ->get(['id', 'nombre', 'direccion', 'principal']));
    }

    public function agregarDireccion(Request $request): JsonResponse
    {
        $c = $this->comprador($request);
        $datos = $request->validate(['nombre' => ['required', 'string', 'max:120'], 'direccion' => ['nullable', 'string', 'max:255']],
            ['nombre.required' => 'Indica un nombre.'], ['direccion' => 'dirección y ciudad']);
        $d = $c->direcciones()->create($datos + ['principal' => ! $c->direcciones()->exists()]);
        $this->bitacora->registrar("Agregó la dirección de entrega «{$d->nombre}»", 'Mi cuenta', $d);

        return response()->json(['message' => 'Dirección agregada.'], 201);
    }

    public function hacerPrincipal(Request $request, int $id): JsonResponse
    {
        $c = $this->comprador($request);
        $d = $c->direcciones()->findOrFail($id);
        DB::transaction(function () use ($c, $d) {
            // E66: la elegida se deja fuera; si ya era la principal, guardarla otra vez no cambiaría nada.
            $c->direcciones()->whereKeyNot($d->id)->update(['principal' => false]);
            $d->update(['principal' => true]);
        });

        return response()->json(['message' => 'Dirección principal actualizada.']);
    }

    /** Mi membresía: planes de su tipo, plan actual y solicitud pendiente. */
    /** Mi membresía (D-14): plan actual y su vencimiento, planes, cobro por verificar, historial y opciones de pago. */
    public function membresia(Request $request): JsonResponse
    {
        $e = $this->empresa($request);
        $pendiente = $this->membresias->cobroPendiente($e);
        $tc = \App\Models\TipoCambio::vigente();

        return response()->json([
            'plan_actual_id' => $e->plan_id,
            'plan_pagado_id' => $this->membresias->planPagado($e),
            'plan_hasta' => $e->plan_hasta?->toDateString(),
            'plan_inicial' => Plan::inicial($e->tipoEmpresa())->nombre,
            'premio_hasta' => $e->premio_hasta?->toDateString(),
            'plan_base' => $e->planBase?->nombre,
            'planes' => Plan::deTipo($e->tipoEmpresa())->get()->map(fn ($p) => MembresiaController::plan($p)),
            'cobro_pendiente' => $pendiente ? ['codigo' => $pendiente->codigo, 'plan' => $pendiente->plan->nombre, 'fecha' => $pendiente->created_at] : null,
            'cobros' => $e->cobros()->where('concepto', \App\Models\Cobro::MEMBRESIA)->with(['plan:id,nombre', 'planActual:id,nombre', 'cupon'])
                ->latest('id')->limit(50)->get()->map(fn ($c) => $this->cobrosSvc->presentar($c)),
            'meses' => MembresiaService::MESES,
            'tipo_cambio' => $tc ? ['valor' => (float) $tc->valor, 'fecha' => $tc->fecha->toDateString()] : null,
            'pago' => config('membresias.datos_pago'),
        ]);
    }

    /** Montos antes de pagar: precio × meses, descuento del cupón y monto en la moneda elegida. */
    public function calcularMembresia(Request $request): JsonResponse
    {
        $e = $this->empresa($request);
        $d = $this->validarPago($request, false);

        return response()->json($this->membresias->calcular($e, Plan::findOrFail($d['plan_id']), (int) $d['meses'], $d['moneda'], $d['cupon'] ?? null));
    }

    public function pagarMembresia(Request $request): JsonResponse
    {
        $e = $this->empresa($request);
        $d = $this->validarPago($request, true);
        $c = $this->membresias->pagar($e, $d, $request->file('comprobante'), $request->user());

        return response()->json(['message' => "Pago {$c->codigo} registrado. JCB activará el plan {$c->plan->nombre} al verificarlo."], 201);
    }

    public function anularCobro(Request $request, \App\Models\Cobro $cobro): JsonResponse
    {
        $e = $this->empresa($request);
        if ($cobro->empresa_type !== $e->getMorphClass() || $cobro->empresa_id !== $e->id || $cobro->concepto !== \App\Models\Cobro::MEMBRESIA) {
            throw new AccessDeniedHttpException('Ese cobro no es de tu empresa.');
        }
        $this->cobrosSvc->anular($cobro, $request->user());

        return response()->json(['message' => "Pago {$cobro->codigo} anulado."]);
    }

    private function validarPago(Request $request, bool $conPago): array
    {
        return $request->validate([
            'plan_id' => ['required', 'integer', 'exists:planes,id'],
            'meses' => ['required', 'integer', Rule::in(MembresiaService::MESES)],
            'moneda' => ['required', Rule::in(['USD', 'PEN'])],
            'cupon' => ['nullable', 'string', 'max:30'],
        ] + ($conPago ? [
            'referencia' => ['required', 'string', 'max:120'],
            'fecha_pago' => ['nullable', 'date', 'before_or_equal:today'],
            'comprobante' => ['required', ...DocumentoService::reglasArchivo()],
        ] : []), [], ['plan_id' => 'plan', 'referencia' => 'referencia del pago', 'fecha_pago' => 'fecha del pago', 'comprobante' => 'voucher']);
    }

    private function empresa(Request $request): Comprador|Fabricante
    {
        return $request->user()->empresa() ?? throw new AccessDeniedHttpException('Esta opción es solo para cuentas de empresa.');
    }

    private function comprador(Request $request): Comprador
    {
        $e = $this->empresa($request);

        return $e instanceof Comprador ? $e : throw new AccessDeniedHttpException('Esta opción es solo para compradores.');
    }
}
