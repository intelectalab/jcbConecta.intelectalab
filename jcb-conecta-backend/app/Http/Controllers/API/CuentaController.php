<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Consentimiento;
use App\Services\BitacoraService;
use App\Services\DosPasosService;
use App\Services\EliminarCuentaService;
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
        private readonly EliminarCuentaService $eliminacion,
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
            'preferencias.*.whatsapp' => ['sometimes', 'boolean'],
        ]);
        $this->notificaciones->guardarPreferencias($request->user(), $datos['preferencias']);

        return response()->json(['message' => 'Preferencias guardadas.']);
    }

    /** WhatsApp (F2-6, D-20): número, aceptación y si el canal está activo en JCB. */
    public function whatsapp(Request $request, \App\Services\WhatsAppService $wa): JsonResponse
    {
        $u = $request->user();

        return response()->json(['numero' => $u->whatsapp, 'aceptado_at' => $u->whatsapp_aceptado_at, 'activo' => $wa->modo() !== 'apagado',
            'prueba' => $wa->modo() === 'prueba']);
    }

    public function aceptarWhatsapp(Request $request, \App\Services\WhatsAppService $wa): JsonResponse
    {
        $datos = $request->validate(['numero' => ['required', 'string', 'max:25'], 'acepto' => ['accepted']],
            ['acepto.accepted' => 'Debes aceptar recibir mensajes por WhatsApp.'], ['numero' => 'número de WhatsApp']);
        $wa->aceptar($request->user(), $datos['numero'], $request->ip());
        $this->bitacora->registrar('Aceptó recibir avisos por WhatsApp', 'Mi cuenta', $request->user());

        return response()->json(['message' => 'Listo: recibirás por WhatsApp los avisos que elijas.']);
    }

    public function retirarWhatsapp(Request $request, \App\Services\WhatsAppService $wa): JsonResponse
    {
        $wa->retirar($request->user());
        $this->bitacora->registrar('Dejó de recibir avisos por WhatsApp', 'Mi cuenta', $request->user());

        return response()->json(['message' => 'Ya no recibirás avisos por WhatsApp.']);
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
        if ($user->dosPasosObligatorio()) {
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

    /** P-79: qué falta cerrar antes de eliminar la cuenta. */
    public function estadoEliminacion(Request $request): JsonResponse
    {
        $pendientes = $this->eliminacion->pendientes($request->user());

        return response()->json(['puede' => $pendientes === [], 'pendientes' => $pendientes]);
    }

    /** P-79: elimina la cuenta con borrado lógico (se conservan los trabajos anteriores). */
    public function eliminar(Request $request): JsonResponse
    {
        $request->validate([
            'password' => ['required', 'current_password:sanctum'],
            'confirmacion' => ['required', 'string', Rule::in(['ELIMINAR'])],
        ], [
            'password.current_password' => 'La contraseña no es correcta.',
            'confirmacion.in' => 'Escribe ELIMINAR para confirmar.',
            'confirmacion.required' => 'Escribe ELIMINAR para confirmar.',
        ]);
        $user = $request->user();
        if ($user->esInterno()) {
            throw ValidationException::withMessages(['password' => 'La cuenta del personal de JCB la da de baja el administrador.']);
        }
        $pendientes = $this->eliminacion->pendientes($user);
        if ($pendientes !== []) {
            $detalle = implode(', ', array_map(fn ($p) => $p['cantidad'].' '.$p['texto'], $pendientes));
            throw ValidationException::withMessages(['password' => "No puedes eliminar tu cuenta todavía. Primero cierra: {$detalle}."]);
        }
        $this->eliminacion->eliminar($user);

        return response()->json(['message' => 'Tu cuenta fue eliminada. Se cerraron todas tus sesiones.']);
    }

    /** P-68 y P-80: política de privacidad completa, pública (tiendas y página /privacidad). */
    public function privacidadPublica(): JsonResponse
    {
        return response()->json(config('privacidad'));
    }
}
