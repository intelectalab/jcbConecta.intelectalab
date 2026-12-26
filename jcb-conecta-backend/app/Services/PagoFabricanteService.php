<?php

namespace App\Services;

use App\Models\AjusteFabricante;
use App\Models\Caso;
use App\Models\Orden;
use App\Models\PagoFabricante;
use App\Models\SolicitudPagoFabricante;
use App\Models\User;
use App\Support\Formato;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/**
 * Pagos de JCB al fabricante (F2-2, flujo 3.2), desde «Anticipo confirmado»:
 *  1. Compras solicita un pago (adelanto al taller o saldo) sin superar lo que queda por pedir.
 *  2. Alguien con nivel «Aprobar» en Pagos lo aprueba o lo rechaza; nunca quien lo solicitó (P-47).
 *  3. Finanzas registra el pago aprobado con su comprobante; el fabricante recibe el aviso.
 * D-31: nunca se paga más de lo que el comprador ya pagó (E53), ni antes de que ambas partes acepten los términos (E54).
 * Saldo = valor de la mercadería ± ajustes aprobados − pagos (P-51). Los ajustes también se aprueban.
 */
class PagoFabricanteService
{
    private const MODULO = 'pagos_fabricante';

    private const BITACORA = 'Pagos al fabricante';

    public function __construct(
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
        private readonly SecuenciaService $secuencias,
    ) {}

    public function solicitar(Orden $o, array $d, User $user): SolicitudPagoFabricante
    {
        $this->exigirNivel($user, 'editar');
        $this->exigirPagable($o, 'monto', true);
        $s = DB::transaction(function () use ($o, $d, $user) {
            $o = Orden::whereKey($o->id)->lockForUpdate()->first();
            $disponible = $o->disponibleParaSolicitar();
            if ((float) $d['monto'] > $disponible + 0.001) {
                // Se dice cuál de los dos topes manda, para saber qué hacer.
                throw ValidationException::withMessages(['monto' => $o->pagableFabricante() < $o->saldoFabricante()
                    ? 'Supera lo que el comprador ya pagó por esta orden: hoy puedes solicitar hasta '.Formato::monto($disponible).'.'
                    : 'Supera lo que queda por solicitar para esta orden ('.Formato::monto($disponible).').']);
            }
            $s = $o->solicitudesPagoFabricante()->create(['codigo' => $this->secuencias->solicitudPago(), 'concepto' => $d['concepto'],
                'monto' => round((float) $d['monto'], 2), 'nota' => $d['nota'] ?? null, 'estado' => SolicitudPagoFabricante::SOLICITADO,
                'solicitado_por' => $user->id]);
            $this->bitacora->registrar("Solicitó el pago {$s->codigo} de ".Formato::monto($s->monto)." al fabricante por {$o->codigo}", self::BITACORA, $s);

            return $s;
        });
        $this->notificaciones->aModulo(self::MODULO, "{$s->codigo}: pago de ".Formato::monto($s->monto)." por {$o->codigo} por aprobar", '/pagos-fabricante');

        return $s;
    }

    public function aprobarSolicitud(SolicitudPagoFabricante $s, User $user): void
    {
        $this->exigirNivel($user, 'aprobar');
        $this->exigirDecidible($s->estado, SolicitudPagoFabricante::SOLICITADO, $s->solicitado_por, $user, 'solicitud');
        $o = $s->orden;
        $this->exigirPagable($o, 'solicitud', true);
        DB::transaction(function () use ($s, $o, $user) {
            $o = Orden::whereKey($o->id)->lockForUpdate()->first();
            // Se vuelve a leer con bloqueo: no se aprueba una solicitud que otro acaba de rechazar.
            $s = SolicitudPagoFabricante::whereKey($s->id)->lockForUpdate()->first();
            $this->exigirDecidible($s->estado, SolicitudPagoFabricante::SOLICITADO, $s->solicitado_por, $user, 'solicitud');
            // Un ajuste aprobado después de la solicitud pudo bajar el saldo: lo comprometido no puede superarlo.
            if ($o->comprometidoFabricante() > $o->pagableFabricante() + 0.001) {
                throw ValidationException::withMessages(['solicitud' => 'Las solicitudes pendientes superan lo que hoy se puede pagar al fabricante ('.Formato::monto($o->pagableFabricante()).'). Rechaza esta y pide el monto correcto.']);
            }
            $s->update(['estado' => SolicitudPagoFabricante::APROBADO, 'decidido_por' => $user->id, 'decidido_at' => now()]);
            $this->bitacora->registrar("Aprobó el pago {$s->codigo} de ".Formato::monto($s->monto)." por {$o->codigo}", self::BITACORA, $s);
        });
        $this->notificaciones->aModulo(self::MODULO, "{$s->codigo} aprobado: registra el pago de ".Formato::monto($s->monto)." por {$o->codigo}", '/pagos-fabricante');
    }

    public function rechazarSolicitud(SolicitudPagoFabricante $s, string $motivo, User $user): void
    {
        $this->exigirNivel($user, 'aprobar');
        $this->exigirDecidible($s->estado, SolicitudPagoFabricante::SOLICITADO, $s->solicitado_por, $user, 'solicitud', SolicitudPagoFabricante::APROBADO);
        $s = DB::transaction(function () use ($s, $motivo, $user) {
            // Mismo orden de bloqueo que aprobar y pagar (orden, luego solicitud): no se rechaza una solicitud que se acaba de pagar.
            Orden::whereKey($s->orden_id)->lockForUpdate()->first();
            $s = SolicitudPagoFabricante::whereKey($s->id)->lockForUpdate()->first();
            $this->exigirDecidible($s->estado, SolicitudPagoFabricante::SOLICITADO, $s->solicitado_por, $user, 'solicitud', SolicitudPagoFabricante::APROBADO);
            $s->update(['estado' => SolicitudPagoFabricante::RECHAZADO, 'decidido_por' => $user->id, 'decidido_at' => now(), 'motivo_rechazo' => $motivo]);
            $this->bitacora->registrar("Rechazó el pago {$s->codigo} ({$motivo})", self::BITACORA, $s);

            return $s;
        });
        if ($s->solicitante) {
            $this->notificaciones->enviar(collect([$s->solicitante]), null, "{$s->codigo} rechazado: {$motivo}", '/pagos-fabricante');
        }
    }

    /** Registra el pago de una solicitud aprobada (por el monto aprobado). */
    public function registrarPago(SolicitudPagoFabricante $s, array $d, ?UploadedFile $comprobante, User $user): PagoFabricante
    {
        $this->exigirNivel($user, 'editar');
        if ($s->estado !== SolicitudPagoFabricante::APROBADO) {
            throw ValidationException::withMessages(['solicitud' => 'Solo se paga una solicitud aprobada.']);
        }
        $o = $s->orden;
        $this->exigirPagable($o, 'solicitud', true);

        $p = DB::transaction(function () use ($s, $o, $d, $comprobante) {
            $o = Orden::whereKey($o->id)->lockForUpdate()->first();
            // Se vuelve a leer con bloqueo: dos registros simultáneos no pueden pagar la misma solicitud.
            $s = SolicitudPagoFabricante::whereKey($s->id)->lockForUpdate()->first();
            if ($s->estado !== SolicitudPagoFabricante::APROBADO) {
                throw ValidationException::withMessages(['solicitud' => 'Solo se paga una solicitud aprobada.']);
            }
            if ((float) $s->monto > $o->pagableFabricante() + 0.001) {
                throw ValidationException::withMessages(['solicitud' => 'El pago supera lo que hoy se puede pagar al fabricante ('.Formato::monto($o->pagableFabricante()).'): su saldo o lo que el comprador ya pagó.']);
            }
            $datos = ['fecha' => $d['fecha'], 'monto' => $s->monto, 'referencia' => $d['referencia'], 'concepto' => "{$s->concepto} ({$s->codigo})"];
            if ($comprobante) {
                $datos += [
                    'comprobante_ruta' => $comprobante->storeAs("ordenes/{$o->id}/pagos", Str::uuid().'.'.strtolower($comprobante->extension()), 'local'),
                    'comprobante_mime' => $comprobante->getMimeType(),
                    'comprobante_nombre' => mb_substr($comprobante->getClientOriginalName(), 0, 200),
                ];
            }
            $p = $o->pagosFabricante()->create($datos);
            $s->update(['estado' => SolicitudPagoFabricante::PAGADO, 'pago_fabricante_id' => $p->id]);
            $this->bitacora->registrar('Pago al fabricante de '.Formato::monto($p->monto)." en {$o->codigo} ({$s->codigo})", self::BITACORA, $o);

            return $p;
        });
        $this->notificaciones->enviar($o->fabricante->usuarios()->get(), 'avance_orden', 'JCB registró un pago de '.Formato::monto($p->monto)." por {$o->codigo}", '/mis-pagos');

        return $p;
    }

    /** Propone un ajuste al saldo del fabricante. Con un caso de la orden, su origen es el reclamo. */
    public function proponerAjuste(Orden $o, array $d, User $user): AjusteFabricante
    {
        $this->exigirNivel($user, 'editar');
        $this->exigirPagable($o, 'monto');
        $caso = null;
        if (! empty($d['caso_id'])) {
            $caso = Caso::where('orden_id', $o->id)->find($d['caso_id'])
                ?? throw ValidationException::withMessages(['caso_id' => 'El caso no pertenece a esta orden.']);
        }
        $a = DB::transaction(function () use ($o, $d, $user, $caso) {
            $a = $o->ajustesFabricante()->create(['codigo' => $this->secuencias->ajuste(), 'monto' => round((float) $d['monto'], 2),
                'motivo' => $d['motivo'], 'detalle' => $d['detalle'], 'origen' => $caso ? AjusteFabricante::RECLAMO : AjusteFabricante::MANUAL,
                'caso_id' => $caso?->id, 'estado' => AjusteFabricante::SOLICITADO, 'solicitado_por' => $user->id]);
            $this->bitacora->registrar("Propuso el ajuste {$a->codigo} de ".Formato::monto($a->monto)." al fabricante por {$o->codigo}", self::BITACORA, $a);

            return $a;
        });
        $this->notificaciones->aModulo(self::MODULO, "{$a->codigo}: ajuste de ".Formato::monto($a->monto)." por {$o->codigo} por aprobar", '/pagos-fabricante');

        return $a;
    }

    public function aprobarAjuste(AjusteFabricante $a, User $user): void
    {
        $this->exigirNivel($user, 'aprobar');
        $this->exigirDecidible($a->estado, AjusteFabricante::SOLICITADO, $a->solicitado_por, $user, 'ajuste');
        $o = $a->orden;
        $this->exigirPagable($o, 'ajuste');
        DB::transaction(function () use ($a, $o, $user) {
            $o = Orden::whereKey($o->id)->lockForUpdate()->first();
            $total = $o->totalFabricante() + (float) $a->monto;
            $usado = $o->pagadoFabricante() + $o->comprometidoFabricante();
            if ($total < 0) {
                throw ValidationException::withMessages(['ajuste' => 'El ajuste deja el valor a pagar al fabricante por debajo de cero.']);
            }
            if ($total + 0.001 < $usado) {
                throw ValidationException::withMessages(['ajuste' => 'Con este ajuste, lo pagado y lo ya solicitado ('.Formato::monto($usado).') superaría lo que se le debe al fabricante ('.Formato::monto($total).'). Rechaza primero las solicitudes pendientes que sobren.']);
            }
            $a->update(['estado' => AjusteFabricante::APROBADO, 'decidido_por' => $user->id, 'decidido_at' => now()]);
            $this->bitacora->registrar("Aprobó el ajuste {$a->codigo} de ".Formato::monto($a->monto)." por {$o->codigo}", self::BITACORA, $a);
        });
        $signo = (float) $a->monto >= 0 ? 'a tu favor' : 'en descuento';
        $this->notificaciones->enviar($o->fabricante->usuarios()->get(), 'avance_orden',
            'JCB aplicó un ajuste de '.Formato::monto(abs((float) $a->monto))." {$signo} en {$o->codigo}: {$a->motivo}", '/mis-pagos');
    }

    public function rechazarAjuste(AjusteFabricante $a, string $motivo, User $user): void
    {
        $this->exigirNivel($user, 'aprobar');
        $this->exigirDecidible($a->estado, AjusteFabricante::SOLICITADO, $a->solicitado_por, $user, 'ajuste');
        $a->update(['estado' => AjusteFabricante::RECHAZADO, 'decidido_por' => $user->id, 'decidido_at' => now(), 'motivo_rechazo' => $motivo]);
        $this->bitacora->registrar("Rechazó el ajuste {$a->codigo} ({$motivo})", self::BITACORA, $a);
        if ($a->solicitante) {
            $this->notificaciones->enviar(collect([$a->solicitante]), null, "{$a->codigo} rechazado: {$motivo}", '/pagos-fabricante');
        }
    }

    /** P-58: al cancelar la orden, lo pendiente se rechaza solo. Se llama dentro de la transacción de la cancelación. */
    public function alCancelarOrden(Orden $o, User $user): void
    {
        $datos = ['decidido_por' => $user->id, 'decidido_at' => now(), 'motivo_rechazo' => 'La orden se canceló.'];
        $o->solicitudesPagoFabricante()->whereIn('estado', SolicitudPagoFabricante::PENDIENTES)->update($datos + ['estado' => SolicitudPagoFabricante::RECHAZADO]);
        $o->ajustesFabricante()->where('estado', AjusteFabricante::SOLICITADO)->update($datos + ['estado' => AjusteFabricante::RECHAZADO]);
    }

    /** Estado del pago de la orden para el fabricante (como en el prototipo): Pagado, Aprobado, Solicitado o Por pagar. */
    public static function estadoPago(Orden $o): string
    {
        $pendientes = $o->solicitudesPagoFabricante->whereIn('estado', SolicitudPagoFabricante::PENDIENTES);

        return match (true) {
            $o->estaCancelada() => Orden::CANCELADA,
            $o->saldoFabricante() <= 0 => SolicitudPagoFabricante::PAGADO,
            $pendientes->contains('estado', SolicitudPagoFabricante::APROBADO) => SolicitudPagoFabricante::APROBADO,
            $pendientes->isNotEmpty() => SolicitudPagoFabricante::SOLICITADO,
            default => 'Por pagar',
        };
    }

    /** $pago: true para dinero que sale; los ajustes solo exigen el anticipo confirmado. */
    private function exigirPagable(Orden $o, string $campo, bool $pago = false): void
    {
        $o->exigirVigente($campo);
        $motivo = $pago ? $o->motivoNoPagable() : ($o->hito_actual < 1 ? 'Se paga al fabricante desde «Anticipo confirmado».' : null);
        if ($motivo) {
            throw ValidationException::withMessages([$campo => $motivo]);
        }
    }

    /** P-47: quien decide tiene «Aprobar» (lo exige la ruta) y no es quien lo pidió; solo se decide lo que está esperando. */
    private function exigirDecidible(string $estado, string $esperado, ?int $solicitante, User $user, string $campo, ?string $tambien = null): void
    {
        if ($estado !== $esperado && $estado !== $tambien) {
            throw ValidationException::withMessages([$campo => 'Ya se decidió: está «'.$estado.'».']);
        }
        if ($solicitante === $user->id) {
            throw ValidationException::withMessages([$campo => 'No puedes aprobar ni rechazar lo que tú solicitaste.']);
        }
    }

    private function exigirNivel(User $user, string $nivel): void
    {
        if ($user->empresa() !== null || ! $user->puede(self::MODULO, $nivel)) {
            throw new AccessDeniedHttpException($nivel === 'aprobar' ? 'Esta acción requiere el nivel «Aprobar» en Pagos y registro económico.' : 'No tienes permiso para gestionar pagos al fabricante.');
        }
    }
}
