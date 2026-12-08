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

    /** OC-AAMM-NNN: correlativo por mes. */
    public function orden(): string
    {
        $mes = now()->format('ym');

        return "OC-{$mes}-".str_pad((string) $this->siguiente("OC-{$mes}"), 3, '0', STR_PAD_LEFT);
    }
}
