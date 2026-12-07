<?php

namespace App\Services;

use App\Models\AlmacenMovimiento;
use App\Models\Orden;
use App\Models\Ubicacion;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Almacén básico: ingresos (el primero lo crea la recepción, P-18) y salidas a despacho
 * (requieren la ficha de envío, P-20). El saldo nunca queda negativo.
 */
class AlmacenService
{
    public function __construct(private readonly SecuenciaService $secuencias, private readonly BitacoraService $bitacora) {}

    /** Ingreso de mercadería de una orden ya recibida en JCB y aún no entregada. Debe llamarse dentro de una transacción. */
    public function ingreso(Orden $o, int $cantidad, int $ubicacionId, ?string $detalle, User $user): AlmacenMovimiento
    {
        $ubicacion = Ubicacion::where('activa', true)->where('es_despacho', false)->find($ubicacionId)
            ?? throw ValidationException::withMessages(['ubicacion_id' => 'Elige una ubicación del almacén.']);
        if ($o->hito_actual === 6) {
            throw ValidationException::withMessages(['orden_id' => 'La orden ya fue entregada al comprador.']);
        }

        return $this->crear($o, AlmacenMovimiento::INGRESO, $cantidad, $ubicacion, $detalle ?: 'Ingreso a almacén', $user);
    }

    /** Ingreso adicional desde la pantalla Almacén: solo para órdenes con recepción registrada (P-18). */
    public function ingresoAdicional(Orden $o, int $cantidad, int $ubicacionId, ?string $detalle, User $user): AlmacenMovimiento
    {
        if (! $o->recepcion) {
            throw ValidationException::withMessages(['orden_id' => 'Primero registra la recepción de la orden en «Recepción y logística».']);
        }

        return DB::transaction(function () use ($o, $cantidad, $ubicacionId, $detalle, $user) {
            Ubicacion::where('activa', true)->where('es_despacho', false)->find($ubicacionId)
                ?? throw ValidationException::withMessages(['ubicacion_id' => 'Elige una ubicación del almacén.']);
            // E32: lo ingresado en total no puede superar la cantidad de la orden.
            Orden::whereKey($o->id)->lockForUpdate()->first();
            $ingresado = (int) $o->movimientos()->where('tipo', AlmacenMovimiento::INGRESO)->sum('cantidad');
            if ($ingresado + $cantidad > $o->cantidad) {
                $disponible = max(0, $o->cantidad - $ingresado);
                throw ValidationException::withMessages(['cantidad' => "La orden es de {$o->cantidad} u. y ya ingresaron {$ingresado} u.: puedes ingresar hasta {$disponible} u."]);
            }

            return $this->ingreso($o, $cantidad, $ubicacionId, $detalle, $user);
        });
    }

    /** Salida a despacho: exige ficha de envío y no supera el saldo. */
    public function salida(Orden $o, int $cantidad, ?string $detalle, User $user): AlmacenMovimiento
    {
        if (! $o->envio) {
            throw ValidationException::withMessages(['cantidad' => 'Registra primero la ficha de envío en «Embalaje y envío».']);
        }

        return DB::transaction(function () use ($o, $cantidad, $detalle, $user) {
            $saldo = Orden::whereKey($o->id)->lockForUpdate()->first()->saldoAlmacen();
            if ($cantidad > $saldo) {
                throw ValidationException::withMessages(['cantidad' => "La salida supera el saldo disponible ({$saldo} u.)."]);
            }

            return $this->crear($o, AlmacenMovimiento::SALIDA, $cantidad, Ubicacion::despacho(), $detalle ?: 'Salida a despacho', $user);
        });
    }

    /** Última ubicación de ingreso de la orden. */
    public function ubicacionActual(Orden $o): ?string
    {
        return $o->movimientos->where('tipo', AlmacenMovimiento::INGRESO)->last()?->ubicacion?->codigo;
    }

    private function crear(Orden $o, string $tipo, int $cantidad, Ubicacion $u, string $detalle, User $user): AlmacenMovimiento
    {
        if ($cantidad < 1) {
            throw ValidationException::withMessages(['cantidad' => 'Indica una cantidad válida.']);
        }
        $m = $o->movimientos()->create([
            'codigo' => 'MV-'.str_pad((string) $this->secuencias->siguiente('MV'), 4, '0', STR_PAD_LEFT),
            'tipo' => $tipo, 'cantidad' => $cantidad, 'ubicacion_id' => $u->id, 'detalle' => mb_substr($detalle, 0, 255),
            'fecha' => today(), 'registrado_por' => $user->id,
        ]);
        $o->unsetRelation('movimientos');
        $this->bitacora->registrar("{$tipo} en almacén · {$o->codigo} · {$cantidad} u. ({$m->codigo})", 'Almacén', $o);

        return $m;
    }
}
