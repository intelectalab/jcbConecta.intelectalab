<?php

namespace App\Services;

use App\Models\Rol;
use App\Models\TokenAcceso;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/**
 * V5 (D-29): «Ver como». El administrador ve la plataforma como la ve otro usuario, para comprobar un problema o dar una
 * demostración. Es solo de consulta: ModoVerComo rechaza las acciones, así nadie actúa en nombre de otro.
 */
class VerComoService
{
    public const TOKEN = 'ver-como';

    public const MINUTOS = 60;

    public function __construct(private readonly SesionService $sesiones, private readonly BitacoraService $bitacora) {}

    /** Token de «ver como» de la petición actual, o null en una sesión normal. */
    public static function activo(?User $user): ?TokenAcceso
    {
        $t = $user?->currentAccessToken();

        return $t instanceof TokenAcceso && $t->visto_por ? $t : null;
    }

    /** Usuarios activos que se pueden ver: todos menos los administradores. */
    public function usuarios(User $admin): Collection
    {
        $this->exigirAdministrador($admin);

        return User::where('activo', true)->whereHas('rol', fn ($q) => $q->where('clave', '!=', Rol::ADMINISTRADOR))
            ->with(['rol:id,clave,nombre,tipo', 'comprador:id,razon_social', 'fabricante:id,razon_social'])->orderBy('name')->get()
            ->map(fn (User $u) => ['id' => $u->id, 'nombre' => $u->name, 'correo' => $u->email, 'rol' => $u->rol->nombre, 'tipo' => $u->rol->tipo,
                'empresa' => $u->empresa()?->razon_social]);
    }

    public function iniciar(User $admin, User $otro, Request $request): string
    {
        $this->exigirAdministrador($admin);
        if ($otro->esAdministrador() || ! $otro->activo) {
            throw ValidationException::withMessages(['usuario' => 'Solo se puede ver como un usuario activo que no sea administrador.']);
        }
        TokenAcceso::where('visto_por', $admin->id)->delete();
        $nuevo = $otro->createToken(self::TOKEN, [SesionService::HABILIDAD_ACCESO], now()->addMinutes(self::MINUTOS));
        $nuevo->accessToken->forceFill(['actividad_at' => now(), 'ip' => $request->ip(), 'visto_por' => $admin->id,
            'dispositivo' => $this->sesiones->dispositivo($request->userAgent())])->save();
        $this->bitacora->registrar("Empezó a ver la plataforma como «{$otro->name}» ({$otro->email})", 'Seguridad', $otro, $admin);

        return $nuevo->plainTextToken;
    }

    public function terminar(User $visto): void
    {
        if ($t = self::activo($visto)) {
            $this->bitacora->registrar("Dejó de ver la plataforma como «{$visto->name}»", 'Seguridad', $visto, User::find($t->visto_por));
            $t->delete();
        }
    }

    private function exigirAdministrador(User $u): void
    {
        if (! $u->esAdministrador() || self::activo($u)) {
            throw new AccessDeniedHttpException('Solo el administrador puede ver la plataforma como otro usuario.');
        }
    }
}
