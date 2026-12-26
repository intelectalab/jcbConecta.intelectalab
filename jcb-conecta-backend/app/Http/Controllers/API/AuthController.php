<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Comprador;
use App\Models\Fabricante;
use App\Models\TokenAcceso;
use App\Models\User;
use App\Notifications\AvisoCorreo;
use App\Services\BitacoraService;
use App\Services\DosPasosService;
use App\Services\SesionService;
use App\Services\VerComoService;
use App\Support\ReglasContrasena;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(
        private readonly SesionService $sesiones,
        private readonly DosPasosService $dosPasos,
        private readonly BitacoraService $bitacora,
    ) {}

    /** Ingreso con correo y contraseña, con límite de intentos por correo e IP. */
    public function login(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'correo' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        // Tres límites (E10): correo + IP (corto), correo desde cualquier IP (largo, con aviso) e IP con cualquier correo (ruta "throttle:login").
        $correo = Str::lower($datos['correo']);
        $clave = 'login:'.$correo.'|'.$request->ip();
        $claveCorreo = 'login-correo:'.$correo;
        $seg = config('jcb.seguridad');
        foreach ([[$clave, $seg['login_max_intentos']], [$claveCorreo, $seg['login_max_por_correo']]] as [$k, $max]) {
            if (RateLimiter::tooManyAttempts($k, $max)) {
                return response()->json(['message' => __('auth.throttle', ['seconds' => RateLimiter::availableIn($k)])], 429);
            }
        }

        $user = User::with('rol')->where('email', $datos['correo'])->first();
        // Si el usuario no existe se compara igual contra un hash, para que el tiempo de respuesta no revele qué cuentas existen.
        $valida = Hash::check($datos['password'], $user?->password ?? '$2y$12$'.str_repeat('a', 53));
        if (! $user || ! $valida) {
            RateLimiter::hit($clave, $seg['login_bloqueo_segundos']);
            RateLimiter::hit($claveCorreo, $seg['login_bloqueo_correo_minutos'] * 60);
            if ($user && RateLimiter::attempts($claveCorreo) === $seg['login_max_por_correo']) {
                $user->notify(new AvisoCorreo(
                    "Bloqueamos el ingreso a tu cuenta por {$seg['login_bloqueo_correo_minutos']} minutos tras varios intentos fallidos. Si no fuiste tú, cambia tu contraseña.", null));
                $this->bitacora->registrar('Ingreso bloqueado por intentos fallidos', 'Seguridad', $user, $user);
            }
            throw ValidationException::withMessages(['correo' => __('auth.failed')]);
        }
        RateLimiter::clear($clave);
        RateLimiter::clear($claveCorreo);

        if (! $user->activo) {
            return response()->json(['message' => $this->motivoInactivo($user)], 403);
        }

        if ($user->requiereDosPasos()) {
            $configurar = $user->two_factor_confirmado_at === null;

            return response()->json([
                'requiere_dos_pasos' => true,
                'configurar' => $configurar,
                'token_temporal' => $this->sesiones->crearTemporal($user),
            ] + ($configurar ? $this->dosPasos->prepararConfiguracion($user) : []));
        }

        return $this->accesoConcedido($user, $request);
    }

    /** Segundo paso: código de la app autenticadora. Usa el token temporal. */
    public function dosPasos(Request $request): JsonResponse
    {
        $datos = $request->validate(['codigo' => ['required', 'string']]);
        $user = $request->user();

        if (! $this->dosPasos->verificar($user, $datos['codigo'])) {
            throw ValidationException::withMessages(['codigo' => 'El código no es correcto o ya venció.']);
        }
        if ($user->two_factor_confirmado_at === null) {
            $this->dosPasos->confirmar($user);
            $this->bitacora->registrar('Configuró la verificación en dos pasos', 'Seguridad', $user, $user);
        }
        $user->currentAccessToken()->delete();

        return $this->accesoConcedido($user, $request);
    }

    public function recuperar(Request $request): JsonResponse
    {
        $datos = $request->validate(['correo' => ['required', 'email']]);
        $user = User::where('email', $datos['correo'])->where('activo', true)->first();
        if ($user) {
            Password::sendResetLink(['email' => $user->email]);
        }

        // Misma respuesta exista o no el correo, para no revelar qué cuentas existen.
        return response()->json(['message' => __('passwords.sent')]);
    }

    public function restablecer(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'token' => ['required', 'string'],
            'correo' => ['required', 'email'],
            'password' => ReglasContrasena::nueva(),
        ]);

        $credenciales = ['email' => $datos['correo'], 'token' => $datos['token'], 'password' => $datos['password'], 'password_confirmation' => $request->input('password_confirmation')];
        $guardar = function (User $user, string $password) {
            $user->forceFill(['password' => $password, 'remember_token' => Str::random(60)])->save();
            $user->tokens()->delete();
            event(new PasswordReset($user));
            // Una contraseña nueva deja sin efecto los demás enlaces del usuario.
            foreach (['users', 'creacion'] as $tipo) {
                Password::broker($tipo)->deleteToken($user);
            }
            $this->bitacora->registrar('Creó una contraseña nueva con el enlace de correo', 'Seguridad', $user, $user);
        };
        // El enlace puede ser de recuperación (60 minutos) o de primer acceso (72 horas).
        $estado = Password::broker('users')->reset($credenciales, $guardar);
        if ($estado === Password::INVALID_TOKEN) {
            $estado = Password::broker('creacion')->reset($credenciales, $guardar);
        }

        if ($estado !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['token' => __($estado)]);
        }

        return response()->json(['message' => __('passwords.reset')]);
    }

    public function logout(Request $request): JsonResponse
    {
        // V5: si cierra sesión el administrador, termina también su vista como otro usuario.
        if (! VerComoService::activo($request->user())) {
            TokenAcceso::where('visto_por', $request->user()->id)->delete();
        }
        $this->bitacora->registrar('Cerró sesión', 'Acceso');
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Sesión cerrada.']);
    }

    public function yo(Request $request): JsonResponse
    {
        return response()->json($this->datosUsuario($request->user()));
    }

    private function accesoConcedido(User $user, Request $request): JsonResponse
    {
        $token = $this->sesiones->crearAcceso($user, $request);
        $this->bitacora->registrar('Ingresó al sistema', 'Acceso', $user, $user);

        return response()->json(['token' => $token, 'usuario' => $this->datosUsuario($user->fresh('rol'))]);
    }

    /** Mensaje según el estado de la empresa del usuario (solicitud en evaluación, suspendida, rechazada). */
    private function motivoInactivo(User $user): string
    {
        $estado = $user->empresa()?->estado;

        return match ($estado) {
            Comprador::PENDIENTE, Fabricante::EN_REVISION, Fabricante::INVITADO => 'Tu solicitud está en evaluación por JCB. Te avisaremos por correo cuando tu cuenta esté activa.',
            Comprador::SUSPENDIDO => 'Tu cuenta está suspendida. Comunícate con JCB.',
            Fabricante::RECHAZADO => 'Tu solicitud no fue aprobada. Comunícate con JCB.',
            default => 'Tu usuario está desactivado. Comunícate con JCB.',
        };
    }

    public function datosUsuario(User $user): array
    {
        $privacidad = $user->consentimientos()->where('documento', 'privacidad')
            ->where('version', config('jcb.privacidad.version'))->value('aceptado_at');

        return [
            'id' => $user->id,
            'nombre' => $user->name,
            'correo' => $user->email,
            'rol' => $user->rol ? ['clave' => $user->rol->clave, 'nombre' => $user->rol->nombre, 'tipo' => $user->rol->tipo] : null,
            'empresa' => ($e = $user->empresa()) ? ['tipo' => $e->tipoEmpresa(), 'id' => $e->id, 'razon_social' => $e->razon_social, 'estado' => $e->estado] : null,
            'dos_pasos_activo' => $user->two_factor_confirmado_at !== null && ! $user->dosPasosExceptuado(),
            'dos_pasos_obligatorio' => $user->dosPasosObligatorio(),
            'privacidad_aceptada_at' => $privacidad,
            'inactividad_minutos' => config('jcb.seguridad.inactividad_minutos'),
            // V5: al ver como otro usuario, quién mira; la web muestra el aviso y el botón para volver.
            'ver_como' => ($t = VerComoService::activo($user)) ? ['administrador' => User::find($t->visto_por)?->name, 'vence_at' => $t->expires_at] : null,
            'puede_ver_como' => $user->esAdministrador(),
        ];
    }
}
