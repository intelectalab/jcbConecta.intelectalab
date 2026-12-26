<?php

namespace App\Support;

use App\Models\Anticipo;
use App\Models\Orden;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** E56: un número de operación bancaria se usa una sola vez, sin importar mayúsculas, espacios ni signos. */
class Operacion
{
    /** «Op. 123-45» y «OP12345» son la misma operación. */
    public static function clave(?string $referencia): string
    {
        return substr(preg_replace('/[^A-Z0-9]/', '', Str::upper(Str::ascii((string) $referencia))), 0, 120);
    }

    /**
     * Debe llamarse dentro de una transacción y después de bloquear la secuencia «AN», que ordena los registros simultáneos.
     * No dice de quién es el otro pago. Un anticipo observado libera su número: se registra de nuevo ya corregido.
     */
    public static function exigirNueva(string $referencia): string
    {
        $clave = self::clave($referencia);
        if ($clave === '') {
            throw ValidationException::withMessages(['referencia' => 'Escribe el número de operación del comprobante.']);
        }
        if (Anticipo::where('referencia_clave', $clave)->where('estado', '!=', Anticipo::OBSERVADO)->exists() || Orden::where('saldo_referencia_clave', $clave)->exists()) {
            throw ValidationException::withMessages(['referencia' => 'Ese número de operación ya se registró. Revisa el comprobante; si es otro pago, comunícate con JCB.']);
        }

        return $clave;
    }
}
