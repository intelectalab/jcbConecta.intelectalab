<?php

namespace App\Services;

use App\Models\Orden;
use App\Models\PagoFabricante;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** Pagos de JCB al fabricante: desde "Anticipo confirmado", sin superar el valor de la mercadería (P-02). */
class PagoFabricanteService
{
    public function __construct(private readonly BitacoraService $bitacora, private readonly NotificacionService $notificaciones) {}

    public function registrar(Orden $o, array $d, ?UploadedFile $comprobante): PagoFabricante
    {
        $o->exigirVigente('monto');
        if ($o->hito_actual < 1) {
            throw ValidationException::withMessages(['monto' => 'Se paga al fabricante desde «Anticipo confirmado».']);
        }

        $p = DB::transaction(function () use ($o, $d, $comprobante) {
            $o = Orden::whereKey($o->id)->lockForUpdate()->first();
            $saldo = $o->saldoFabricante();
            if ((float) $d['monto'] > $saldo + 0.001) {
                throw ValidationException::withMessages(['monto' => 'El pago supera el saldo por pagar al fabricante ('.\App\Support\Formato::monto($saldo).').']);
            }
            $datos = ['fecha' => $d['fecha'], 'monto' => round((float) $d['monto'], 2), 'referencia' => $d['referencia'], 'concepto' => $d['concepto']];
            if ($comprobante) {
                $datos += [
                    'comprobante_ruta' => $comprobante->storeAs("ordenes/{$o->id}/pagos", Str::uuid().'.'.strtolower($comprobante->extension()), 'local'),
                    'comprobante_mime' => $comprobante->getMimeType(),
                    'comprobante_nombre' => mb_substr($comprobante->getClientOriginalName(), 0, 200),
                ];
            }
            $p = $o->pagosFabricante()->create($datos);
            $this->bitacora->registrar('Pago al fabricante de '.\App\Support\Formato::monto($p->monto)." en {$o->codigo} ({$p->concepto})", 'Pagos al fabricante', $o);

            return $p;
        });
        $this->notificaciones->enviar($o->fabricante->usuarios()->get(), 'avance_orden', 'JCB registró un pago de '.\App\Support\Formato::monto($p->monto)." por {$o->codigo}", "/mis-ordenes/{$o->id}");

        return $p;
    }
}
