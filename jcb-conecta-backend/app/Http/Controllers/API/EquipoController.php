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
            'rol_id' => ['required', 'integer', Rule::exists('roles', 'id')->where('tipo', Rol::TIPO_INTERNO)],
        ]);
        $user = $this->equipo->crear($datos);

        return response()->json(['message' => 'Usuario agregado. Le enviamos un correo para crear su contraseña.', 'id' => $user->id], 201);
    }

    public function update(Request $request, User $usuario): JsonResponse
    {
        $datos = $request->validate([
            'rol_id' => ['sometimes', 'integer', Rule::exists('roles', 'id')->where('tipo', Rol::TIPO_INTERNO)],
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

    /**
     * Matriz de permisos (P-47): nivel de cada rol interno en cada módulo interno (los del Administrador).
     * El Administrador siempre tiene "aprobar" y no se edita.
     */
    public function permisos(): JsonResponse
    {
        $roles = Rol::where('tipo', Rol::TIPO_INTERNO)->orderBy('orden')->with('modulos')->get();
        $admin = $roles->firstWhere('clave', Rol::ADMINISTRADOR);

        return response()->json([
            'niveles' => Rol::NIVELES,
            'roles' => $roles->map(fn (Rol $r) => ['id' => $r->id, 'nombre' => $r->nombre, 'editable' => $r->clave !== Rol::ADMINISTRADOR]),
            'modulos' => ($admin?->modulos ?? collect())->where('activo', true)->sortBy('nombre')->values()->map(fn (Modulo $m) => [
                'clave' => $m->clave,
                'nombre' => $m->nombre,
                'niveles' => $roles->mapWithKeys(fn (Rol $r) => [$r->id => $r->clave === Rol::ADMINISTRADOR ? 'aprobar'
                    : $r->modulos->firstWhere('id', $m->id)?->pivot->nivel]),
            ]),
        ]);
    }

    /** Cambia el nivel de un rol en un módulo; nivel vacío = sin acceso. */
    public function guardarPermiso(Request $request): JsonResponse
    {
        $d = $request->validate([
            'rol_id' => ['required', 'integer', Rule::exists('roles', 'id')->where('tipo', Rol::TIPO_INTERNO)],
            'modulo' => ['required', 'string', Rule::exists('modulos', 'clave')],
            'nivel' => ['nullable', Rule::in(Rol::NIVELES)],
        ]);
        $this->equipo->cambiarNivel(Rol::findOrFail($d['rol_id']), $d['modulo'], $d['nivel'] ?? null);

        return response()->json(['message' => 'Permiso actualizado.']);
    }
}
