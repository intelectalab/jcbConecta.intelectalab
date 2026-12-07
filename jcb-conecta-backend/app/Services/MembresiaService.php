<?php

namespace App\Services;

use App\Models\Comprador;
use App\Models\Fabricante;
use App\Models\Plan;
use App\Models\SolicitudPlan;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Planes y solicitudes de cambio de plan (P-10: la empresa solicita, JCB aplica al registrar el pago). */
class MembresiaService
{
    public function __construct(
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
        private readonly EmpresaService $empresas,
    ) {}

    public function actualizarPlan(Plan $plan, array $datos, User $actor): Plan
    {
        $plan->update($datos + ['updated_by' => $actor->id]);
        $this->bitacora->registrar("Actualizó el plan {$plan->nombre} ({$plan->tipo})", 'Membresías', $plan);

        return $plan;
    }

    public function solicitudPendiente(Comprador|Fabricante $empresa): ?SolicitudPlan
    {
        return $empresa->solicitudesPlan()->where('estado', SolicitudPlan::PENDIENTE)->with('plan')->first();
    }

    public function solicitar(Comprador|Fabricante $empresa, Plan $plan, User $user): SolicitudPlan
    {
        if ($plan->tipo !== $empresa->tipoEmpresa()) {
            throw ValidationException::withMessages(['plan_id' => 'El plan no corresponde a tu tipo de cuenta.']);
        }
        if ($plan->id === $empresa->plan_id) {
            throw ValidationException::withMessages(['plan_id' => 'Ya tienes ese plan.']);
        }
        if ($this->solicitudPendiente($empresa)) {
            throw ValidationException::withMessages(['plan_id' => 'Ya tienes una solicitud de cambio de plan pendiente.']);
        }
        $s = $empresa->solicitudesPlan()->create([
            'plan_actual_id' => $empresa->plan_id, 'plan_id' => $plan->id,
            'estado' => SolicitudPlan::PENDIENTE, 'solicitado_por' => $user->id,
        ]);
        $this->bitacora->registrar("Solicitó cambiar al plan {$plan->nombre}", 'Membresías', $empresa);
        $this->notificaciones->aModulo('membresias', "«{$empresa->razon_social}» solicitó el plan {$plan->nombre}", '/membresias');

        return $s;
    }

    public function aplicar(SolicitudPlan $s, string $referencia, User $actor): void
    {
        $this->asegurarPendiente($s);
        DB::transaction(function () use ($s, $referencia, $actor) {
            $this->empresas->cambiarPlan($s->empresa, $s->plan);
            $s->update(['estado' => SolicitudPlan::APLICADA, 'referencia_pago' => $referencia, 'resuelto_por' => $actor->id, 'resuelto_at' => now()]);
        });
    }

    public function rechazar(SolicitudPlan $s, ?string $nota, User $actor): void
    {
        $this->asegurarPendiente($s);
        $s->update(['estado' => SolicitudPlan::RECHAZADA, 'nota' => $nota, 'resuelto_por' => $actor->id, 'resuelto_at' => now()]);
        $this->bitacora->registrar("Rechazó la solicitud de plan {$s->plan->nombre} de «{$s->empresa->razon_social}»", 'Membresías', $s);
        $this->notificaciones->enviar($s->empresa->usuarios()->get(), 'novedades',
            "Tu solicitud del plan {$s->plan->nombre} no fue aplicada.".($nota ? " {$nota}" : ''), '/mi-membresia');
    }

    private function asegurarPendiente(SolicitudPlan $s): void
    {
        if ($s->estado !== SolicitudPlan::PENDIENTE) {
            throw ValidationException::withMessages(['solicitud' => 'La solicitud ya fue resuelta.']);
        }
    }
}
