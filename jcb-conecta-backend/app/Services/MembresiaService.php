<?php

namespace App\Services;

use App\Models\Cobro;
use App\Models\Comprador;
use App\Models\Fabricante;
use App\Models\Plan;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Planes y membresía pagada (F2-5, D-7): la empresa paga por transferencia con voucher y JCB aprueba el cobro.
 * El plan pagado vence en plan_hasta y la empresa vuelve al plan inicial sin perder datos.
 */
class MembresiaService
{
    public const MESES = [1, 3, 6, 12];

    public function __construct(
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
        private readonly CobroService $cobros,
    ) {}

    public function actualizarPlan(Plan $plan, array $datos, User $actor): Plan
    {
        $plan->update($datos + ['updated_by' => $actor->id]);
        $this->bitacora->registrar("Actualizó el plan {$plan->nombre} ({$plan->tipo})", 'Membresías', $plan);

        return $plan;
    }

    public function cobroPendiente(Comprador|Fabricante $empresa): ?Cobro
    {
        return $empresa->cobros()->where('concepto', Cobro::MEMBRESIA)->where('estado', Cobro::PENDIENTE)->with('plan')->first();
    }

    public function exigirSinPagoPendiente(Comprador|Fabricante $empresa): void
    {
        if ($this->cobroPendiente($empresa)) {
            throw ValidationException::withMessages(['plan_id' => 'Ya tienes un pago de membresía por verificar.']);
        }
    }

    /** Montos del pago (para mostrarlos antes de pagar). */
    public function calcular(Comprador|Fabricante $empresa, Plan $plan, int $meses, string $moneda, ?string $cupon): array
    {
        $this->validarPlan($empresa, $plan, $meses);
        $precio = self::precio($plan) * $meses;
        $c = $cupon ? $this->cobros->cupon($empresa, $cupon) : null;

        return $this->cobros->calcular($precio, $c, $moneda) + ['periodo' => $this->periodo($empresa, $plan, $meses)];
    }

    /** Registra el pago de la membresía (cobro Pendiente) y avisa a JCB. */
    public function pagar(Comprador|Fabricante $empresa, array $d, UploadedFile $comprobante, User $user): Cobro
    {
        $plan = Plan::findOrFail($d['plan_id']);
        $meses = (int) $d['meses'];
        $this->validarPlan($empresa, $plan, $meses);
        $this->exigirSinPagoPendiente($empresa);
        $cupon = ! empty($d['cupon']) ? $this->cobros->cupon($empresa, $d['cupon']) : null;
        $montos = $this->cobros->calcular(self::precio($plan) * $meses, $cupon, $d['moneda']);
        $cobro = DB::transaction(fn () => $this->cobros->crear($empresa, [
            'concepto' => Cobro::MEMBRESIA, 'plan_id' => $plan->id, 'plan_actual_id' => $empresa->plan_id, 'meses' => $meses,
            'precio' => $montos['precio'], 'cupon_id' => $cupon?->id, 'descuento' => $montos['descuento'], 'monto' => $montos['monto'],
            'moneda' => $montos['moneda'], 'tipo_cambio' => $montos['tipo_cambio'], 'monto_moneda' => $montos['monto_moneda'],
        ], $d, $comprobante, $user));
        $this->bitacora->registrar("Pagó el plan {$plan->nombre} por {$meses} ".($meses === 1 ? 'mes' : 'meses').' ('.CobroService::textoMonto($cobro).", {$cobro->codigo})", 'Membresías', $empresa);
        $this->notificaciones->aModulo('membresias', "«{$empresa->razon_social}» pagó el plan {$plan->nombre}: cobro {$cobro->codigo} por verificar", '/membresias');

        return $cobro;
    }

    /** Aprueba el cobro: aplica el plan con su vigencia (D-7). */
    public function aprobar(Cobro $c, User $actor): void
    {
        $this->asegurarMembresia($c);
        $this->cobros->asegurarPendiente($c);
        DB::transaction(function () use ($c, $actor) {
            $empresa = $c->empresa;
            $periodo = $this->periodo($empresa, $c->plan, $c->meses);
            // Un solo aviso a la empresa (el de abajo): por eso no se usa EmpresaService::cambiarPlan.
            // Con un premio de referidos vigente y un plan pagado igual o menor, el premio sigue y el pagado queda de base (D-7).
            if ($this->premioVigente($empresa) && $c->plan->orden <= $empresa->plan->orden) {
                $empresa->update(['plan_base_id' => $c->plan_id, 'plan_hasta' => $periodo['hasta']]);
            } else {
                $empresa->update(['plan_id' => $c->plan_id, 'plan_hasta' => $periodo['hasta'], 'plan_base_id' => null, 'premio_hasta' => null]);
            }
            $this->cobros->resolver($c, Cobro::APROBADO, null, $actor, ['vigente_desde' => $periodo['desde'], 'vigente_hasta' => $periodo['hasta']]);
            $this->bitacora->registrar("Aprobó el cobro {$c->codigo} de «{$empresa->razon_social}»: plan {$c->plan->nombre} hasta el ".Carbon::parse($periodo['hasta'])->format('d/m/Y'), 'Membresías', $c);
            $this->notificaciones->enviar($empresa->usuarios()->get(), 'membresia',
                "Confirmamos tu pago {$c->codigo}. Tu plan {$c->plan->nombre} rige hasta el ".Carbon::parse($periodo['hasta'])->format('d/m/Y').'.', '/mi-membresia');
        });
    }

    public function rechazar(Cobro $c, string $nota, User $actor): void
    {
        $this->asegurarMembresia($c);
        $this->cobros->asegurarPendiente($c);
        $this->cobros->resolver($c, Cobro::RECHAZADO, $nota, $actor);
        $this->bitacora->registrar("Rechazó el cobro {$c->codigo} de «{$c->empresa->razon_social}»", 'Membresías', $c);
        $this->notificaciones->enviar($c->empresa->usuarios()->get(), 'membresia', "Tu pago {$c->codigo} del plan {$c->plan->nombre} no fue aprobado. {$nota}", '/mi-membresia');
    }

    /**
     * Tarea diaria (D-7): avisa 7 días y 1 día antes del vencimiento y devuelve al plan inicial los planes vencidos.
     * Si la empresa tiene un premio vigente, el premio sigue y al terminar vuelve al plan inicial.
     */
    public function vencer(): array
    {
        $avisos = 0;
        $vencidos = 0;
        foreach ([Comprador::class, Fabricante::class] as $clase) {
            foreach ([7, 1] as $dias) {
                $clase::whereDate('plan_hasta', today()->addDays($dias))->with('plan')->get()->each(function ($e) use ($dias, &$avisos) {
                    $this->notificaciones->enviar($e->usuarios()->get(), 'membresia', "Tu plan {$e->plan->nombre} vence ".($dias === 1 ? 'mañana' : "en {$dias} días")
                        .' ('.$e->plan_hasta->format('d/m/Y').'). Renuévalo en Mi membresía para no perder sus beneficios.', '/mi-membresia', $this->enlaceRenovacion($e));
                    $avisos++;
                });
            }
            $clase::whereNotNull('plan_hasta')->whereDate('plan_hasta', '<', today())->with('plan')->get()->each(function ($e) use (&$vencidos) {
                $inicial = Plan::inicial($e->tipoEmpresa());
                DB::transaction(function () use ($e, $inicial) {
                    if ($e->premio_hasta && $e->premio_hasta->gte(today())) {
                        $e->update(['plan_base_id' => $inicial->id, 'plan_hasta' => null]);
                    } else {
                        $anterior = $e->plan->nombre;
                        $e->update(['plan_id' => $inicial->id, 'plan_hasta' => null]);
                        $this->bitacora->registrar("Venció el plan {$anterior} de «{$e->razon_social}»: vuelve al plan {$inicial->nombre}", 'Membresías', $e);
                        $this->notificaciones->enviar($e->usuarios()->get(), 'membresia', "Tu plan {$anterior} venció y volviste al plan {$inicial->nombre}. Tus datos se mantienen.", '/mi-membresia');
                    }
                });
                $vencidos++;
            });
        }

        return ['avisos' => $avisos, 'vencidos' => $vencidos];
    }

    /** D-37: el correo de vencimiento lleva directo a pagar la renovación de un mes; sin nada que cobrar, a Mi membresía. */
    private function enlaceRenovacion(Comprador|Fabricante $e): ?string
    {
        $plan = Plan::find($this->planPagado($e));
        if (! $plan || self::precio($plan) <= 0 || $this->cobroPendiente($e)) {
            return null;
        }

        return app(EnlacePagoService::class)->crear($e, $plan, 1, null)['ruta'];
    }

    /** Plan que la empresa paga: el base si tiene un premio de referidos vigente; si no, el actual. */
    public function planPagado(Comprador|Fabricante $empresa): int
    {
        return $this->premioVigente($empresa) && $empresa->plan_base_id ? $empresa->plan_base_id : $empresa->plan_id;
    }

    private function premioVigente(Comprador|Fabricante $empresa): bool
    {
        return $empresa->premio_hasta !== null && $empresa->premio_hasta->gte(today());
    }

    /** Periodo que cubriría el pago: renovación del plan pagado desde su vencimiento; otro plan desde hoy. */
    public function periodo(Comprador|Fabricante $empresa, Plan $plan, int $meses): array
    {
        $desde = $plan->id === $this->planPagado($empresa) && $empresa->plan_hasta && $empresa->plan_hasta->gte(today())
            ? $empresa->plan_hasta->copy()->addDay() : today();

        return ['desde' => $desde->toDateString(), 'hasta' => $desde->copy()->addMonthsNoOverflow($meses)->subDay()->toDateString()];
    }

    public function validarPlan(Comprador|Fabricante $empresa, Plan $plan, int $meses): void
    {
        if ($plan->tipo !== $empresa->tipoEmpresa()) {
            throw ValidationException::withMessages(['plan_id' => 'El plan no corresponde a tu tipo de cuenta.']);
        }
        if (self::precio($plan) <= 0) {
            throw ValidationException::withMessages(['plan_id' => "El plan {$plan->nombre} es gratis: es al que vuelves cuando vence tu plan."]);
        }
        if (! in_array($meses, self::MESES, true)) {
            throw ValidationException::withMessages(['meses' => 'Elige 1, 3, 6 o 12 meses.']);
        }
    }

    /** Precio mensual sin impuesto del plan (regla 7). */
    public static function precio(Plan $plan): float
    {
        return (float) \App\Support\Impuesto::sinImpuesto($plan->precio_mensual, $plan->precio_incluye_impuesto);
    }

    private function asegurarMembresia(Cobro $c): void
    {
        if ($c->concepto !== Cobro::MEMBRESIA) {
            throw ValidationException::withMessages(['cobro' => 'Ese cobro es de publicidad: se resuelve en Publicidad.']);
        }
    }
}

