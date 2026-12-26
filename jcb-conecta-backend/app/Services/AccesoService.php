<?php

namespace App\Services;

use App\Models\User;
use App\Notifications\EnlaceContrasena;
use Illuminate\Support\Facades\Password;

/** Envío de enlaces para crear contraseña y habilitación de usuarios de una empresa. */
class AccesoService
{
    public function enviarEnlaceCreacion(User $user): void
    {
        $token = Password::broker('creacion')->createToken($user);
        $user->notify(new EnlaceContrasena($token, EnlaceContrasena::CREAR));
    }

    /** Activa a los usuarios de la empresa; a quienes nunca ingresaron les envía el enlace para crear su contraseña. */
    public function habilitarUsuariosDe($empresa): void
    {
        foreach ($empresa->usuarios()->get() as $user) {
            if (! $user->activo) {
                $user->update(['activo' => true]);
            }
            if ($user->ultimo_acceso_at === null) {
                $this->enviarEnlaceCreacion($user);
            }
        }
    }

    /** Desactiva a los usuarios de la empresa y cierra sus sesiones. */
    public function bloquearUsuariosDe($empresa): void
    {
        foreach ($empresa->usuarios()->get() as $user) {
            $user->update(['activo' => false]);
            $user->tokens()->delete();
        }
    }
}
