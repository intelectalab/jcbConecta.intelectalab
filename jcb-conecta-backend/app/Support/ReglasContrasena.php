<?php

namespace App\Support;

use Illuminate\Validation\Rules\Password;

/** Regla única de contraseña: 10 caracteres o más, con números y símbolos. */
class ReglasContrasena
{
    public static function nueva(): array
    {
        return ['required', 'string', 'confirmed', Password::min(10)->letters()->numbers()->symbols()];
    }
}
