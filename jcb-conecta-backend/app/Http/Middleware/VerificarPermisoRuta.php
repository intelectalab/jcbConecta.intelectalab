<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Aplica config/permisos_rutas.php: cada ruta de la API declara qué módulos la permiten.
 * Una ruta sin declarar se rechaza (y el test RutasDeclaradasTest falla).
 * P-47: además exige el nivel de la ruta (config/niveles_rutas.php): ver para consultas, editar para acciones, aprobar si se declara.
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
        $nivel = $this->nivelRequerido($nombre, $request);
        foreach ((array) $permitidos as $modulo) {
            if ($user?->puede($modulo, $nivel)) {
                return $next($request);
            }
        }
        $mensaje = collect((array) $permitidos)->contains(fn ($m) => $user?->puedeUsarModulo($m))
            ? ($nivel === 'aprobar' ? 'Esta acción requiere el nivel «Aprobar» en este módulo.' : 'Tu nivel en este módulo es solo de consulta.')
            : 'No tienes permiso para realizar esta acción.';

        return response()->json(['message' => $mensaje], 403);
    }

    private function nivelRequerido(string $nombre, Request $request): string
    {
        if (in_array($nombre, config('niveles_rutas.aprobar', []), true)) {
            return 'aprobar';
        }

        return $request->isMethodSafe() ? 'ver' : 'editar';
    }
}
