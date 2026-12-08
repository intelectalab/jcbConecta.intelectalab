<?php

namespace App\Services;

use App\Models\Rol;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Reglas de negocio de los usuarios internos de JCB. */
class EquipoService
{
    public function __construct(private readonly BitacoraService $bitacora, private readonly AccesoService $acceso) {}

    public function crear(array $datos): User
    {
        $rol = Rol::findOrFail($datos['rol_id']);
        $user = DB::transaction(function () use ($datos, $rol) {
            $user = User::create([
                'name' => $datos['nombre'],
                'email' => $datos['correo'],
                // Contraseña aleatoria que nadie conoce: el usuario crea la suya con el enlace.
                'password' => Str::password(32),
                'rol_id' => $rol->id,
                'activo' => true,
            ]);
            $this->bitacora->registrar("Agregó al usuario interno «{$user->name}» ({$rol->nombre})", 'Equipo y permisos', $user);

            return $user;
        });
        $this->enviarEnlaceAcceso($user);

        return $user;
    }

    public function actualizar(User $actor, User $usuario, array $datos): void
    {
        $this->asegurarInterno($usuario);

        if ($usuario->is($actor) && (array_key_exists('rol_id', $datos) || (isset($datos['activo']) && ! $datos['activo']))) {
            throw ValidationException::withMessages(['usuario' => 'No puedes cambiar tu propio rol ni desactivarte.']);
        }

        $dejaDeSerAdmin = $usuario->esAdministrador() && $usuario->activo && (
            (isset($datos['rol_id']) && (int) $datos['rol_id'] !== $usuario->rol_id) ||
            (isset($datos['activo']) && ! $datos['activo'])
        );
        if ($dejaDeSerAdmin && $this->administradoresActivos() <= 1) {
            throw ValidationException::withMessages(['usuario' => 'Debe quedar al menos un Administrador activo.']);
        }

        DB::transaction(function () use ($usuario, $datos) {
            if (isset($datos['rol_id']) && (int) $datos['rol_id'] !== $usuario->rol_id) {
                $nuevo = Rol::findOrFail($datos['rol_id']);
                $usuario->update(['rol_id' => $nuevo->id]);
                $this->bitacora->registrar("Cambió el rol de «{$usuario->name}» a {$nuevo->nombre}", 'Equipo y permisos', $usuario);
            }
            if (isset($datos['activo']) && (bool) $datos['activo'] !== $usuario->activo) {
                $usuario->update(['activo' => (bool) $datos['activo']]);
                if (! $usuario->activo) {
                    $usuario->tokens()->delete();
                }
                $this->bitacora->registrar(($usuario->activo ? 'Activó' : 'Desactivó')." al usuario «{$usuario->name}»", 'Equipo y permisos', $usuario);
            }
        });
    }

    public function enviarEnlaceAcceso(User $usuario): void
    {
        $this->asegurarInterno($usuario);
        $this->acceso->enviarEnlaceCreacion($usuario);
    }

    /**
     * P-47: nivel de un rol interno en un módulo interno. Sin nivel, el rol pierde el módulo.
     * Al dar acceso, el módulo toma la sección y el orden del menú del Administrador.
     */
    public function cambiarNivel(Rol $rol, string $clave, ?string $nivel): void
    {
        if ($rol->clave === Rol::ADMINISTRADOR) {
            throw ValidationException::withMessages(['rol_id' => 'El Administrador tiene acceso total y no se modifica.']);
        }
        $admin = Rol::where('clave', Rol::ADMINISTRADOR)->firstOrFail();
        $base = $admin->modulos()->where('modulos.clave', $clave)->first()
            ?? throw ValidationException::withMessages(['modulo' => 'El módulo no es de uso interno.']);
        $actual = $rol->modulos()->where('modulos.id', $base->id)->first()?->pivot->nivel;
        if ($actual === $nivel) {
            return;
        }
        DB::transaction(function () use ($rol, $base, $nivel, $actual) {
            if ($nivel === null) {
                $rol->modulos()->detach($base->id);
            } elseif ($actual === null) {
                $rol->modulos()->attach($base->id, ['seccion' => $base->pivot->seccion, 'titulo' => $base->pivot->titulo,
                    'orden_seccion' => $base->pivot->orden_seccion, 'orden' => $base->pivot->orden, 'nivel' => $nivel]);
            } else {
                $rol->modulos()->updateExistingPivot($base->id, ['nivel' => $nivel]);
            }
            $this->bitacora->registrar("Permiso de {$rol->nombre} en «{$base->nombre}»: ".($actual ?? 'sin acceso').' → '.($nivel ?? 'sin acceso'), 'Equipo y permisos');
        });
        Rol::olvidarPermisos();
    }

    private function administradoresActivos(): int
    {
        return User::where('activo', true)->whereHas('rol', fn ($q) => $q->where('clave', Rol::ADMINISTRADOR))->count();
    }

    private function asegurarInterno(User $usuario): void
    {
        if (! $usuario->esInterno()) {
            throw new NotFoundHttpException('El usuario no pertenece al equipo de JCB.');
        }
    }
}
