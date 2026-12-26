<?php

namespace App\Services;

use App\Models\Envio;
use App\Models\Orden;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Embalaje y ficha de envío (P-20):
 *  - se registra desde "Control de calidad" (etapa 3), como en el prototipo;
 *  - la fecha de salida exige la mercadería recibida en JCB (etapa 5);
 *  - la fecha de entrega exige la salida, todo el saldo del almacén despachado, y marca el hito 6;
 *  - con la entrega registrada la ficha queda cerrada.
 */
class EnvioService
{
    public function __construct(private readonly OrdenService $ordenes, private readonly BitacoraService $bitacora) {}

    public function guardar(Orden $o, array $d, ?UploadedFile $foto, User $user): Envio
    {
        $e = $o->envio;
        if ($e?->fecha_entrega) {
            throw ValidationException::withMessages(['fecha_entrega' => 'El envío ya fue entregado: la ficha está cerrada.']);
        }
        $o->exigirVigente();
        // F2-4: si la orden viaja en un consolidado, su salida y su entrega se registran en el consolidado.
        $c = $o->consolidado();
        if ($c && ((! empty($d['fecha_salida']) && $d['fecha_salida'] !== $e?->fecha_salida?->toDateString()) || ! empty($d['fecha_entrega']))) {
            throw ValidationException::withMessages(['fecha_salida' => "La orden viaja en el consolidado {$c->codigo}: su salida y su entrega se registran en «Consolidación y exportación»."]);
        }
        if ($o->hito_actual === 6) {
            throw ValidationException::withMessages(['orden' => 'La orden ya fue entregada al comprador.']);
        }
        if ($o->hito_actual < 3) {
            throw ValidationException::withMessages(['orden' => 'El embalaje se registra desde «Control de calidad».']);
        }
        if (! empty($d['fecha_salida']) && $o->hito_actual < 5) {
            throw ValidationException::withMessages(['fecha_salida' => 'La salida se registra cuando la mercadería fue recibida en JCB.']);
        }
        $entrega = ! empty($d['fecha_entrega']);
        if ($entrega) {
            $o->exigirSaldoPagado('fecha_entrega');
            if (empty($d['fecha_salida'])) {
                throw ValidationException::withMessages(['fecha_entrega' => 'Indica primero la fecha de salida.']);
            }
            $saldo = $o->saldoAlmacen();
            if ($saldo > 0) {
                throw ValidationException::withMessages(['fecha_entrega' => "Aún quedan {$saldo} u. en el almacén: registra la salida a despacho antes de la entrega."]);
            }
        }

        return DB::transaction(function () use ($o, $e, $d, $foto, $user, $entrega) {
            if ($foto) {
                $d['foto_ruta'] = $foto->storeAs("ordenes/{$o->id}/envio", Str::uuid().'.'.strtolower($foto->extension()), 'local');
                $d['foto_mime'] = $foto->getMimeType();
            }
            $e = $e ? tap($e)->update($d) : $o->envio()->create($d);
            $this->bitacora->registrar("Ficha de embalaje y envío de {$o->codigo}: ".Envio::estadoDe($e), 'Embalaje y envío', $o);
            if ($entrega) {
                $this->ordenes->registrarEntrega($o->fresh(), $user);
            }

            return $e;
        });
    }
}
