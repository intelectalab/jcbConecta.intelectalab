<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Aplica config/permisos_rutas.php: cada ruta de la API declara qué módulos la permiten.
 * Una ruta sin declarar se rechaza (y el test RutasDeclaradasTest falla).
 */
class VerificarPermisoRuta
{
    public function handle(Request $request, Closure $next): Response
    {
        $nombre = $request->route()?->getName();
        $permitidos = $nombre ? (config('permisos_rutas')[$nombre] ?? null) : null;

        if ($permitidos === null) {
            return response()->json(['message' => 'Ruta no declarada en permisos.'], 403);
        }
        if ($permitidos === 'publica' || $permitidos === 'autenticado') {
            return $next($request);
        }

        $user = $request->user();
        foreach ((array) $permitidos as $modulo) {
            if ($user?->puedeUsarModulo($modulo)) {
                return $next($request);
            }
        }

        return response()->json(['message' => 'No tienes permiso para realizar esta acción.'], 403);
    }
}
