<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Modulo;
use App\Models\Rol;
use App\Models\User;
use App\Services\EquipoService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Equipo y permisos: usuarios internos de JCB y matriz de permisos por rol. */
class EquipoController extends Controller
{
    public function __construct(private readonly EquipoService $equipo) {}

    public function index(): JsonResponse
    {
        return response()->json([
            'usuarios' => User::internos()->with('rol:id,clave,nombre')->orderBy('name')->get()
                ->map(fn (User $u) => [
                    'id' => $u->id,
                    'nombre' => $u->name,
                    'correo' => $u->email,
                    'rol' => ['id' => $u->rol->id, 'nombre' => $u->rol->nombre],
                    'activo' => $u->activo,
                    'ultimo_acceso_at' => $u->ultimo_acceso_at,
                    'dos_pasos_activo' => $u->two_factor_confirmado_at !== null,
                ]),
            'roles' => Rol::where('tipo', Rol::TIPO_INTERNO)->orderBy('orden')->get(['id', 'clave', 'nombre']),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:160'],
            'correo' => ['required', 'email', 'max:160', Rule::unique('users', 'email')],
            'rol_id' => ['required', Rule::exists('roles', 'id')->where('tipo', Rol::TIPO_INTERNO)],
        ]);
        $user = $this->equipo->crear($datos);

        return response()->json(['message' => 'Usuario agregado. Le enviamos un correo para crear su contraseña.', 'id' => $user->id], 201);
    }

    public function update(Request $request, User $usuario): JsonResponse
    {
        $datos = $request->validate([
            'rol_id' => ['sometimes', Rule::exists('roles', 'id')->where('tipo', Rol::TIPO_INTERNO)],
            'activo' => ['sometimes', 'boolean'],
        ]);
        $this->equipo->actualizar($request->user(), $usuario, $datos);

        return response()->json(['message' => 'Usuario actualizado.']);
    }

    public function reenviarAcceso(User $usuario): JsonResponse
    {
        $this->equipo->enviarEnlaceAcceso($usuario);

        return response()->json(['message' => 'Enlace de acceso enviado a '.$usuario->email.'.']);
    }

    /** Matriz de permisos: módulos activos por rol interno. */
    public function permisos(): JsonResponse
    {
        $roles = Rol::where('tipo', Rol::TIPO_INTERNO)->orderBy('orden')->with('modulos:id')->get();

        return response()->json([
            'roles' => $roles->map(fn (Rol $r) => ['id' => $r->id, 'nombre' => $r->nombre]),
            'modulos' => Modulo::where('activo', true)->orderBy('nombre')->get()->map(fn (Modulo $m) => [
                'clave' => $m->clave,
                'nombre' => $m->nombre,
                'roles' => $roles->filter(fn (Rol $r) => $r->modulos->contains('id', $m->id))->pluck('id')->values(),
            ]),
        ]);
    }
}
