<?php

namespace App\Services;

use App\Models\Calificacion;
use App\Models\Comprador;
use App\Models\Fabricante;
use App\Models\Orden;
use App\Models\OrdenEvidencia;
use App\Models\OrdenHito;
use App\Models\Recepcion;
use App\Models\User;
use App\Support\Formato;
use App\Support\Operacion;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Reglas de la orden: hitos TRADE PROTECT, términos, evidencias, recepción, saldo y calificación. Los reclamos están en CasoService. */
class OrdenService
{
    /** Módulos internos que ven todas las órdenes. */
    public const MODULOS_INTERNOS = ['ordenes', 'advance', 'recepcion', 'planificacion', 'almacen', 'envios', 'pagos_fabricante', 'trading'];

    public function __construct(
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
        private readonly FiltroContactoService $filtro,
        private readonly SecuenciaService $secuencias,
    ) {}

    public function visiblesPara(User $user): Builder
    {
        $q = Orden::query()->with(['comprador:id,razon_social,ciudad,plan_id', 'fabricante:id,razon_social,rubro,ruc,plan_id', 'producto.imagenes', 'hitos', 'casos', 'anticipo', 'cotizacion:id,codigo']);
        $e = $user->empresa();

        return match (true) {
            $e instanceof Comprador => $q->where('comprador_id', $e->id),
            $e instanceof Fabricante => $q->where('fabricante_id', $e->id),
            collect(self::MODULOS_INTERNOS)->contains(fn ($m) => $user->puedeUsarModulo($m)) => $q,
            default => $q->whereRaw('1 = 0'),
        };
    }

    public function propia(User $user, int $id): Orden
    {
        return $this->visiblesPara($user)->find($id) ?? throw new NotFoundHttpException('La orden no existe.');
    }

    public function parte(User $user): ?string
    {
        $e = $user->empresa();

        return $e instanceof Comprador ? 'comprador' : ($e instanceof Fabricante ? 'fabricante' : null);
    }

    /**
     * Registra el siguiente hito. 1 se registra al vincular el anticipo y 5 al registrar la recepción (P-18).
     * 2 a 4: el fabricante (o JCB). 6: con la fecha de entrega del envío (P-20). El hito 2 exige los términos de ambas partes (P-19).
     */
    public function avanzarHito(Orden $o, int $numero, User $user): Orden
    {
        if ($numero !== $o->hito_actual + 1) {
            throw ValidationException::withMessages(['numero' => 'Los hitos se registran en orden: el siguiente es «'.(Orden::ETAPAS[$o->hito_actual + 1] ?? '—').'».']);
        }
        $parte = $this->parte($user);
        $error = match (true) {
            $o->estaCancelada() => 'La orden está cancelada.',
            $numero === 1 => 'Este hito se registra al vincular el anticipo en ADVANCE CONTROL.',
            $numero === 5 => 'Este hito se registra al registrar la recepción en «Recepción e inspección».',
            $numero === 6 => 'La entrega se registra con la fecha de entrega de la ficha de envío, en «Embalaje y envío» (P-20).',
            in_array($numero, [2, 3, 4], true) && $parte === 'comprador' => 'Este hito lo reporta el fabricante.',
            $parte === null && ! $user->puedeUsarModulo('ordenes') => 'No tienes permiso para registrar hitos.',
            $numero === 2 && ! $o->terminosCompletos() => 'La producción no se inicia hasta que el comprador y el fabricante acepten los términos.',
            default => null,
        };
        if ($error) {
            throw ValidationException::withMessages(['numero' => $error]);
        }
        $this->registrarHito($o, $numero, $user);

        return $o->fresh();
    }

    private function registrarHito(Orden $o, int $numero, User $user): void
    {
        DB::transaction(function () use ($o, $numero, $user) {
            OrdenHito::where('orden_id', $o->id)->where('numero', $numero)->update(['fecha_real' => now(), 'registrado_por' => $user->id]);
            $o->update(['hito_actual' => $numero]); // evento updated: el hito 6 aplica el anticipo (regla 6)
            $this->bitacora->registrar('Hito «'.Orden::ETAPAS[$numero]."» en {$o->codigo}", 'TRADE PROTECT', $o);
        });
        $texto = "{$o->codigo}: ".Orden::ETAPAS[$numero];
        $this->notificaciones->enviar($o->comprador->usuarios()->get(), 'avance_orden', $texto, "/mis-ordenes/{$o->id}");
        if ($this->parte($user) !== 'fabricante') {
            $this->notificaciones->enviar($o->fabricante->usuarios()->get(), 'avance_orden', $texto, "/mis-ordenes/{$o->id}");
        }
        $this->notificaciones->aModulo('ordenes', "{$o->codigo} avanzó: ".Orden::ETAPAS[$numero], "/ordenes/{$o->id}");
    }

    public function aceptarTerminos(Orden $o, User $user, ?string $ip): void
    {
        $parte = $this->parte($user) ?? throw new AccessDeniedHttpException('Los términos los aceptan el comprador y el fabricante.');
        $o->exigirVigente('terminos');
        if ($o->terminos()->where('parte', $parte)->exists()) {
            throw ValidationException::withMessages(['terminos' => 'Ya aceptaste los términos de esta orden.']);
        }
        $o->terminos()->create(['parte' => $parte, 'user_id' => $user->id, 'aceptado_at' => now(), 'ip' => $ip]);
        $this->bitacora->registrar("Términos de {$o->codigo} aceptados por {$parte}", 'TRADE PROTECT', $o);
    }

    /** Evidencias de producción (fotos, video o informe) del fabricante, desde "Anticipo confirmado" hasta "Despachado". */
    public function subirEvidencia(Orden $o, UploadedFile $archivo, User $user): OrdenEvidencia
    {
        if ($this->parte($user) !== 'fabricante') {
            throw new AccessDeniedHttpException('Las evidencias las carga el fabricante.');
        }
        if ($o->estaCancelada() || $o->hito_actual < 1 || $o->hito_actual > 4) {
            throw ValidationException::withMessages(['archivo' => 'Las evidencias se cargan durante la producción (desde «Anticipo confirmado» hasta «Despachado desde Gamarra»).']);
        }
        $mime = (string) $archivo->getMimeType();
        $tipo = str_starts_with($mime, 'image/') ? 'foto' : (str_starts_with($mime, 'video/') ? 'video' : 'documento');
        $ruta = $archivo->storeAs("ordenes/{$o->id}/evidencias", Str::uuid().'.'.strtolower($archivo->extension()), 'local');
        $e = $o->evidencias()->create(['hito' => $o->hito_actual, 'tipo' => $tipo, 'ruta' => $ruta, 'mime' => $mime,
            'nombre_original' => mb_substr($archivo->getClientOriginalName(), 0, 200), 'user_id' => $user->id]);
        $this->bitacora->registrar("Cargó evidencia ({$tipo}) en {$o->codigo}", 'TRADE PROTECT', $o);

        return $e;
    }

    /** Recepción en el almacén de JCB: marca el hito 5 (P-18). */
    /**
     * Recepción en el almacén de JCB: crea el lote (P-54) y marca el hito 5 (P-18).
     * $completar corre dentro de la misma transacción: inspección e ingreso al almacén (F2-3, InspeccionService).
     */
    public function registrarRecepcion(Orden $o, array $d, User $user, ?\Closure $completar = null): Recepcion
    {
        if ($o->hito_actual !== 4) {
            throw ValidationException::withMessages(['orden' => 'Solo se recibe una orden despachada desde Gamarra.']);
        }
        $r = DB::transaction(function () use ($o, $d, $user, $completar) {
            $r = $o->recepcion()->create($d + ['registrado_por' => $user->id,
                'lote' => 'LT-'.str_pad((string) $this->secuencias->siguiente('LT'), 4, '0', STR_PAD_LEFT)]);
            $o->setRelation('recepcion', $r);
            $this->bitacora->registrar("Registró la recepción de {$o->codigo} ({$r->estado}, {$r->bultos} bultos, lote {$r->lote})", 'Recepción', $o);
            if ($completar) {
                $completar($r);
            }

            return $r;
        });
        $this->registrarHito($o, 5, $user);

        return $r;
    }

    /** Hito 6 "Entregado al comprador": lo registra la ficha de envío con su fecha de entrega (P-20). */
    public function registrarEntrega(Orden $o, User $user): void
    {
        if ($o->hito_actual !== 5) {
            throw ValidationException::withMessages(['fecha_entrega' => 'Solo se entrega una orden recibida en JCB.']);
        }
        $o->exigirSaldoPagado('fecha_entrega');
        $this->registrarHito($o, 6, $user);
    }

    /**
     * E55, E56 y D-34: JCB escribe el monto que recibió; debe cubrir el saldo y su número de operación no puede repetirse.
     * Queda «Por confirmar»: no cuenta como cobrado ni libera la mercadería hasta que lo confirma otra persona.
     */
    public function registrarPagoSaldo(Orden $o, string $referencia, float $monto, User $user): void
    {
        $o = DB::transaction(function () use ($o, $referencia, $monto, $user) {
            $o = Orden::whereKey($o->id)->lockForUpdate()->first();
            $o->exigirVigente('referencia');
            $this->exigirPuedeSaldo($o, 'registrar', $user);
            if ($o->hito_actual < 4 || $o->saldo_registrado_at) {
                throw ValidationException::withMessages(['referencia' => 'El saldo se registra cuando la orden fue despachada y aún no tiene un pago registrado.']);
            }
            $saldo = $o->montoSaldo();
            if ($saldo <= 0) {
                throw ValidationException::withMessages(['monto' => 'La orden no tiene saldo pendiente: el anticipo cubrió el total.']);
            }
            if (round($monto, 2) < $saldo) {
                throw ValidationException::withMessages(['monto' => 'El monto recibido no cubre el saldo de '.Formato::monto($saldo).'.']);
            }
            $this->secuencias->bloquear('AN');
            $o->update(['saldo_registrado_at' => now(), 'saldo_registrado_por' => $user->id, 'saldo_monto' => round($monto, 2), 'saldo_referencia' => $referencia,
                'saldo_referencia_clave' => Operacion::exigirNueva($referencia)]);
            $this->bitacora->registrar("Registró el pago del saldo de {$o->codigo}, por confirmar: ".Formato::monto($monto)." ({$referencia})", 'ADVANCE CONTROL', $o);

            return $o;
        });
        $this->notificaciones->aModulo('advance', "Saldo de {$o->codigo} registrado: falta confirmarlo", '/advance-control');
    }

    /** D-34: otra persona confirma el pago del saldo, o lo devuelve con el motivo para que se registre de nuevo. */
    public function resolverSaldo(Orden $o, bool $confirmar, ?string $motivo, User $user): void
    {
        $o = DB::transaction(function () use ($o, $confirmar, $motivo, $user) {
            $o = Orden::whereKey($o->id)->lockForUpdate()->first();
            if (! $o->saldoPorConfirmar()) {
                throw ValidationException::withMessages(['accion' => 'La orden no tiene un pago del saldo por confirmar.']);
            }
            $this->exigirPuedeSaldo($o, 'confirmar', $user);
            $pago = Formato::monto($o->saldo_monto)." ({$o->saldo_referencia})";
            if ($confirmar) {
                $o->exigirVigente('accion');
                $misma = $o->saldo_registrado_por === $user->id ? '. Registró y confirmó la misma persona' : '';
                $o->update(['saldo_pagado_at' => now(), 'saldo_confirmado_por' => $user->id]);
                $this->bitacora->registrar("Confirmó el pago del saldo de {$o->codigo}: {$pago}{$misma}", 'ADVANCE CONTROL', $o);
            } else {
                $o->update(['saldo_registrado_at' => null, 'saldo_registrado_por' => null, 'saldo_monto' => null, 'saldo_referencia' => null, 'saldo_referencia_clave' => null]);
                $this->bitacora->registrar("Devolvió el pago del saldo de {$o->codigo}: {$pago}. Motivo: {$motivo}", 'ADVANCE CONTROL', $o);
            }

            return $o;
        });
        if ($confirmar) {
            $this->notificaciones->enviar($o->comprador->usuarios()->get(), 'anticipo_confirmado', "Confirmamos el pago del saldo de {$o->codigo}", "/mis-ordenes/{$o->id}");
        } else {
            $this->notificaciones->aModulo('advance', "El saldo de {$o->codigo} se devolvió: {$motivo}", "/ordenes/{$o->id}");
        }
    }

    private function exigirPuedeSaldo(Orden $o, string $accion, User $user): void
    {
        if ($error = $o->motivoNoPuedeSaldo($accion, $user)) {
            throw new AccessDeniedHttpException($error);
        }
    }

    /** Calificación del comprador al fabricante: una vez, con la orden entregada. */
    public function calificar(Orden $o, int $estrellas, ?string $comentario, User $user): Calificacion
    {
        if ($this->parte($user) !== 'comprador' || $o->hito_actual !== 6) {
            throw ValidationException::withMessages(['estrellas' => 'Se califica al fabricante cuando la orden fue entregada.']);
        }
        if ($o->calificacion) {
            throw ValidationException::withMessages(['estrellas' => 'Ya calificaste esta orden.']);
        }
        $this->filtro->exigirSinContacto(['comentario' => $comentario]);
        $c = $o->calificacion()->create(['fabricante_id' => $o->fabricante_id, 'comprador_id' => $o->comprador_id, 'estrellas' => $estrellas, 'comentario' => $comentario]);
        $this->bitacora->registrar("Calificó con {$estrellas} estrellas a «{$o->fabricante->razon_social}» por {$o->codigo}", 'Calificaciones', $o);

        return $c;
    }
}
