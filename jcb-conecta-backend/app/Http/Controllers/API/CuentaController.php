<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Consentimiento;
use App\Services\BitacoraService;
use App\Services\DosPasosService;
use App\Services\NotificacionService;
use App\Services\SesionService;
use App\Support\ReglasContrasena;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Mi cuenta y seguridad: perfil, notificaciones, contraseña, dos pasos, sesiones y privacidad. */
class CuentaController extends Controller
{
    public function __construct(
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
        private readonly SesionService $sesiones,
        private readonly DosPasosService $dosPasos,
    ) {}

    public function actualizarPerfil(Request $request): JsonResponse
    {
        $datos = $request->validate(['nombre' => ['required', 'string', 'max:160']]);
        $request->user()->update(['name' => $datos['nombre']]);
        $this->bitacora->registrar('Actualizó su perfil', 'Mi cuenta', $request->user());

        return response()->json(['message' => 'Datos guardados.']);
    }

    public function preferencias(Request $request): JsonResponse
    {
        return response()->json($this->notificaciones->preferencias($request->user()));
    }

    public function guardarPreferencias(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'preferencias' => ['required', 'array'],
            'preferencias.*.evento' => ['required', Rule::in(array_keys($this->notificaciones->eventos()))],
            'preferencias.*.app' => ['required', 'boolean'],
            'preferencias.*.correo' => ['required', 'boolean'],
        ]);
        $this->notificaciones->guardarPreferencias($request->user(), $datos['preferencias']);

        return response()->json(['message' => 'Preferencias guardadas.']);
    }

    public function cambiarPassword(Request $request): JsonResponse
    {
        $request->validate([
            'password_actual' => ['required', 'current_password:sanctum'],
            'password' => array_merge(ReglasContrasena::nueva(), ['different:password_actual']),
        ], ['password.different' => 'La nueva contraseña debe ser distinta de la actual.']);

        $user = $request->user();
        $user->update(['password' => $request->input('password')]);
        $this->sesiones->cerrarTodas($user, $user->currentAccessToken()->id);
        $this->bitacora->registrar('Cambió su contraseña', 'Seguridad', $user);

        return response()->json(['message' => 'Contraseña actualizada. Se cerraron tus otras sesiones.']);
    }

    public function sesiones(Request $request): JsonResponse
    {
        return response()->json($this->sesiones->activas($request->user(), $request->user()->currentAccessToken()->id));
    }

    public function cerrarSesion(Request $request, int $id): JsonResponse
    {
        if ($id === $request->user()->currentAccessToken()->id) {
            throw ValidationException::withMessages(['id' => 'Para cerrar esta sesión usa «Cerrar sesión».']);
        }
        if (! $this->sesiones->cerrar($request->user(), $id)) {
            return response()->json(['message' => 'La sesión no existe.'], 404);
        }
        $this->bitacora->registrar('Cerró una sesión activa', 'Seguridad', $request->user());

        return response()->json(['message' => 'Sesión cerrada.']);
    }

    public function iniciarDosPasos(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user->two_factor_confirmado_at) {
            throw ValidationException::withMessages(['codigo' => 'La verificación en dos pasos ya está activa.']);
        }

        return response()->json($this->dosPasos->prepararConfiguracion($user));
    }

    public function confirmarDosPasos(Request $request): JsonResponse
    {
        $datos = $request->validate(['codigo' => ['required', 'string']]);
        $user = $request->user();
        if (! $this->dosPasos->verificar($user, $datos['codigo'])) {
            throw ValidationException::withMessages(['codigo' => 'El código no es correcto o ya venció.']);
        }
        $this->dosPasos->confirmar($user);
        $this->bitacora->registrar('Activó la verificación en dos pasos', 'Seguridad', $user);

        return response()->json(['message' => 'Verificación en dos pasos activada.']);
    }

    public function desactivarDosPasos(Request $request): JsonResponse
    {
        $request->validate(['password' => ['required', 'current_password:sanctum']]);
        $user = $request->user();
        if ($user->esInterno()) {
            throw ValidationException::withMessages(['password' => 'La verificación en dos pasos es obligatoria para el personal de JCB.']);
        }
        $this->dosPasos->desactivar($user);
        $this->bitacora->registrar('Desactivó la verificación en dos pasos', 'Seguridad', $user);

        return response()->json(['message' => 'Verificación en dos pasos desactivada.']);
    }

    public function privacidad(Request $request): JsonResponse
    {
        return response()->json([
            'version' => config('jcb.privacidad.version'),
            'texto' => config('jcb.privacidad.texto'),
            'aceptado_at' => $request->user()->consentimientos()->where('documento', Consentimiento::PRIVACIDAD)
                ->where('version', config('jcb.privacidad.version'))->value('aceptado_at'),
        ]);
    }

    public function aceptarPrivacidad(Request $request): JsonResponse
    {
        $consentimiento = Consentimiento::firstOrCreate(
            ['user_id' => $request->user()->id, 'documento' => Consentimiento::PRIVACIDAD, 'version' => config('jcb.privacidad.version')],
            ['aceptado_at' => now(), 'ip' => $request->ip()]
        );
        if ($consentimiento->wasRecentlyCreated) {
            $this->bitacora->registrar('Aceptó la política de privacidad (versión '.$consentimiento->version.')', 'Mi cuenta', $request->user());
        }

        return response()->json(['message' => 'Política de privacidad aceptada.', 'aceptado_at' => $consentimiento->aceptado_at]);
    }
}
