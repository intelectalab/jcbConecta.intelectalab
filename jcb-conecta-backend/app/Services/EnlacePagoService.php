<?php

namespace App\Services;

use App\Models\Cobro;
use App\Models\Comprador;
use App\Models\EnlacePago;
use App\Models\Fabricante;
use App\Models\Plan;
use App\Models\User;
use App\Support\Reglas;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * D-37 (V10): pagar la membresía sin entrar a la plataforma ni a la app. Quien abre el enlace solo ve el plan, el monto y los
 * datos para transferir, y sube el voucher: el cobro queda Pendiente y JCB lo verifica igual que los demás.
 */
class EnlacePagoService
{
    public function __construct(private readonly MembresiaService $membresias, private readonly BitacoraService $bitacora) {}

    /** Crea el enlace y anula los anteriores de la empresa. Devuelve la ruta con el token, que no se puede volver a leer. */
    public function crear(Comprador|Fabricante $e, Plan $plan, int $meses, ?User $user): array
    {
        $this->membresias->exigirSinPagoPendiente($e);
        $this->membresias->validarPlan($e, $plan, $meses);
        $token = Str::random(48);
        $dias = (int) Reglas::valor('enlace_pago_dias');
        $enlace = DB::transaction(function () use ($e, $plan, $meses, $user, $token, $dias) {
            $this->de($e)->whereNull('usado_at')->whereNull('anulado_at')->update(['anulado_at' => now()]);

            return EnlacePago::create(['token_hash' => hash('sha256', $token), 'empresa_type' => $e->getMorphClass(), 'empresa_id' => $e->id, 'plan_id' => $plan->id,
                'meses' => $meses, 'expira_at' => now()->addDays($dias), 'creado_por' => $user?->id]);
        });
        $this->bitacora->registrar("Generó un enlace de pago del plan {$plan->nombre} para «{$e->razon_social}» (vence el {$enlace->expira_at->format('d/m/Y')})", 'Membresías', $e);

        return ['ruta' => "/pagar/{$token}", 'url' => rtrim(explode(',', config('jcb.frontend_url'))[0], '/')."/pagar/{$token}", 'expira_at' => $enlace->expira_at];
    }

    private function de(Comprador|Fabricante $e)
    {
        return EnlacePago::where('empresa_type', $e->getMorphClass())->where('empresa_id', $e->id);
    }

    /** El enlace si aún sirve. El mensaje no dice de quién era. */
    public function vigente(string $token, bool $bloquear = false): EnlacePago
    {
        $l = EnlacePago::where('token_hash', hash('sha256', $token))->when($bloquear, fn ($q) => $q->lockForUpdate())->first();
        if (! $l || $l->anulado_at || $l->expira_at->isPast() || ! $l->empresa) {
            throw new NotFoundHttpException('Este enlace de pago no existe o ya venció. Pide uno nuevo a JCB o genéralo en «Mi membresía».');
        }
        if ($l->usado_at) {
            throw new NotFoundHttpException('Con este enlace ya se registró un pago. JCB lo está verificando o ya lo resolvió.');
        }

        return $l;
    }

    public function pagar(string $token, array $d, UploadedFile $comprobante): Cobro
    {
        return DB::transaction(function () use ($token, $d, $comprobante) {
            $l = $this->vigente($token, true);
            $usuario = $l->empresa->usuarios()->orderBy('id')->first() ?? throw ValidationException::withMessages(['referencia' => 'La empresa no tiene usuarios activos. Comunícate con JCB.']);
            $c = $this->membresias->pagar($l->empresa, ['plan_id' => $l->plan_id, 'meses' => $l->meses] + $d, $comprobante, $usuario);
            $l->update(['usado_at' => now(), 'cobro_id' => $c->id]);
            $this->bitacora->registrar("El cobro {$c->codigo} se registró con un enlace de pago", 'Membresías', $c, $usuario);

            return $c;
        });
    }
}
