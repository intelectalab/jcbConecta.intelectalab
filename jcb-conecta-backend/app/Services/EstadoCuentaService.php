<?php

namespace App\Services;

use App\Models\Anticipo;
use App\Models\Comprador;
use App\Models\Orden;

/**
 * Estado de cuenta del comprador (regla 5, una sola consulta para la pantalla, el Excel y el PDF):
 *  - Cargos: el total de cada orden (valor + comisión o margen, P-02); estado = etapa de la orden (P-16).
 *  - Abonos: anticipos Confirmado, Comprometido o Aplicado y el pago del saldo registrado por JCB.
 *    Los anticipos en otros estados se listan sin abono (Pendiente, En verificación, Reembolsado, Cerrado sin aplicar).
 *  - Saldo por pagar = cargos - abonos, sin negativos; si los abonos superan a los cargos, la diferencia es saldo a favor.
 */
class EstadoCuentaService
{
    public function de(Comprador $c): array
    {
        $ordenes = Orden::where('comprador_id', $c->id)->with(['producto:id,nombre', 'anticipo'])->get();
        $anticipos = Anticipo::where('comprador_id', $c->id)->get();

        $mov = collect();
        foreach ($ordenes as $o) {
            // P-58: una orden cancelada no genera cargo.
            $mov->push(['fecha' => $o->created_at->toDateString(), 'orden' => 0, 'concepto' => "Orden {$o->codigo} · {$o->producto->nombre}",
                'estado' => $o->etapa(), 'cargo' => $o->cancelada_at ? 0.0 : (float) $o->total_comprador, 'abono' => 0.0, 'no_suma' => $o->cancelada_at !== null]);
            if ($o->saldo_pagado_at) {
                $mov->push(['fecha' => $o->saldo_pagado_at->toDateString(), 'orden' => 2, 'concepto' => "Pago del saldo {$o->codigo} · {$o->saldo_referencia}",
                    'estado' => Orden::SALDO_PAGADO, 'cargo' => 0.0, 'abono' => $o->montoSaldo()]);
            }
        }
        foreach ($anticipos as $a) {
            $valido = in_array($a->estado, Anticipo::VALIDOS, true);
            $mov->push(['fecha' => $a->fecha_pago->toDateString(), 'orden' => 1, 'concepto' => "Anticipo {$a->codigo} · {$a->referencia}",
                'estado' => $a->estado, 'cargo' => 0.0, 'abono' => $valido ? (float) $a->monto : 0.0, 'no_suma' => ! $valido]);
        }

        $saldo = 0.0;
        $filas = $mov->sortBy([['fecha', 'asc'], ['orden', 'asc']])->values()->map(function ($m) use (&$saldo) {
            $saldo = round($saldo + $m['cargo'] - $m['abono'], 2);
            unset($m['orden']);

            return $m + ['saldo' => $saldo, 'no_suma' => $m['no_suma'] ?? false];
        });

        return [
            'comprador' => $c->razon_social,
            'indicadores' => [
                'anticipos_confirmados' => round((float) $anticipos->whereIn('estado', Anticipo::VALIDOS)->sum('monto'), 2),
                'ordenes' => round((float) $ordenes->sum('total_comprador'), 2),
                'cantidad_ordenes' => $ordenes->count(),
                'saldo_por_pagar' => max(0, $saldo),
                'saldo_a_favor' => max(0, -$saldo),
            ],
            'movimientos' => $filas->all(),
        ];
    }
}
