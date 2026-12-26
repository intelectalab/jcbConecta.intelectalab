<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

/** Códigos correlativos sin huecos (CT-0001, MU-0001, OC-2612-001). Debe llamarse dentro de una transacción. */
class SecuenciaService
{
    public function siguiente(string $clave): int
    {
        DB::table('secuencias')->insertOrIgnore(['clave' => $clave, 'ultimo' => 0, 'created_at' => now(), 'updated_at' => now()]);
        $ultimo = DB::table('secuencias')->where('clave', $clave)->lockForUpdate()->value('ultimo') + 1;
        DB::table('secuencias')->where('clave', $clave)->update(['ultimo' => $ultimo, 'updated_at' => now()]);

        return $ultimo;
    }

    /** Ordena procesos simultáneos sin gastar un número. */
    public function bloquear(string $clave): void
    {
        DB::table('secuencias')->insertOrIgnore(['clave' => $clave, 'ultimo' => 0, 'created_at' => now(), 'updated_at' => now()]);
        DB::table('secuencias')->where('clave', $clave)->lockForUpdate()->value('ultimo');
    }

    public function cotizacion(): string
    {
        return 'CT-'.str_pad((string) $this->siguiente('CT'), 4, '0', STR_PAD_LEFT);
    }

    public function muestra(): string
    {
        return 'MU-'.str_pad((string) $this->siguiente('MU'), 4, '0', STR_PAD_LEFT);
    }

    public function caso(): string
    {
        return 'RC-'.str_pad((string) $this->siguiente('RC'), 4, '0', STR_PAD_LEFT);
    }

    /** SP-0001: solicitud de pago al fabricante (F2-2). */
    public function solicitudPago(): string
    {
        return 'SP-'.str_pad((string) $this->siguiente('SP'), 4, '0', STR_PAD_LEFT);
    }

    /** AJ-0001: ajuste al saldo del fabricante (F2-2). */
    public function ajuste(): string
    {
        return 'AJ-'.str_pad((string) $this->siguiente('AJ'), 4, '0', STR_PAD_LEFT);
    }

    /** C-0001: consolidado de exportación (F2-4). */
    public function consolidado(): string
    {
        return 'C-'.str_pad((string) $this->siguiente('C'), 4, '0', STR_PAD_LEFT);
    }

    /** CB-0001: cobro de membresía o de publicidad (F2-5). */
    public function cobro(): string
    {
        return 'CB-'.str_pad((string) $this->siguiente('CB'), 4, '0', STR_PAD_LEFT);
    }

    /** PB-0001: contratación de un espacio de publicidad (F2-5). */
    public function publicidad(): string
    {
        return 'PB-'.str_pad((string) $this->siguiente('PB'), 4, '0', STR_PAD_LEFT);
    }

    /** ON-0001: orden de compra nacional de JCB al fabricante (modalidad B, F2-2). */
    public function ordenNacional(): string
    {
        return 'ON-'.str_pad((string) $this->siguiente('ON'), 4, '0', STR_PAD_LEFT);
    }

    /** OC-AAMM-NNN: correlativo por mes. */
    public function orden(): string
    {
        $mes = now()->format('ym');

        return "OC-{$mes}-".str_pad((string) $this->siguiente("OC-{$mes}"), 3, '0', STR_PAD_LEFT);
    }
}
