<?php

namespace App\Http\Middleware;

use App\Models\TokenAcceso;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Cierra la sesión por inactividad (regla 9) y rechaza a usuarios desactivados.
 * La actividad se guarda como máximo una vez por minuto para no escribir en cada petición.
 */
class ControlarSesion
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        $token = $user?->currentAccessToken();

        if ($user && ! $user->activo) {
            $user->tokens()->delete();

            return response()->json(['message' => 'Tu usuario está desactivado.', 'codigo' => 'usuario_inactivo'], 401);
        }

        if ($token instanceof TokenAcceso && $token->exists) {
            $limite = now()->subMinutes(config('jcb.seguridad.inactividad_minutos'));
            if ($token->actividad_at && $token->actividad_at->lt($limite)) {
                $token->delete();

                return response()->json(['message' => 'Tu sesión se cerró por inactividad. Ingresa de nuevo.', 'codigo' => 'sesion_inactiva'], 401);
            }
            if (! $token->actividad_at || $token->actividad_at->lt(now()->subMinute())) {
                $token->forceFill(['actividad_at' => now()])->saveQuietly();
            }
        }

        return $next($request);
    }
}
