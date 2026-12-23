<?php

namespace App\Http\Middleware;

use App\Models\User;
use App\Services\VerComoService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * V5 (D-29): con un token de «ver como» la plataforma es solo de consulta. Se permiten las lecturas y las rutas de
 * PERMITIDAS; se rechazan las acciones y lo privado del usuario (PRIVADAS). Si el administrador deja de serlo o se
 * desactiva, el token se borra.
 */
class ModoVerComo
{
    /** No guardan nada: terminar la vista y calcular montos. */
    private const PERMITIDAS = ['ver-como.terminar', 'auth.logout', 'mi-membresia.calcular', 'mi-publicidad.calcular'];

    /** El chat se revisa en «Chat · revisión», que deja registro; las sesiones son del usuario. */
    private const PRIVADAS = ['chat.index', 'chat.show', 'cuenta.sesiones'];

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        $token = VerComoService::activo($user);
        if (! $token) {
            return $next($request);
        }
        $admin = User::find($token->visto_por);
        if (! $admin?->activo || ! $admin->esAdministrador()) {
            $token->delete();

            return response()->json(['message' => 'La vista como otro usuario terminó.', 'codigo' => 'no_autenticado'], 401);
        }
        $ruta = $request->route()?->getName();
        if (in_array($ruta, self::PRIVADAS, true)) {
            return response()->json(['message' => str_starts_with($ruta, 'chat.')
                ? 'Las conversaciones se revisan en «Chat · revisión», con tu propia cuenta.' : 'Estos datos son privados del usuario.', 'codigo' => 'ver_como'], 403);
        }
        if (! $request->isMethodSafe() && ! in_array($ruta, self::PERMITIDAS, true)) {
            return response()->json(['message' => "Estás viendo la plataforma como {$user->name}: es solo de consulta. Vuelve a tu cuenta para hacer cambios.", 'codigo' => 'ver_como'], 403);
        }

        return $next($request);
    }
}
