<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\RateLimiter;
use PragmaRX\Google2FA\Google2FA;

/** Verificación en dos pasos con app autenticadora (TOTP). */
class DosPasosService
{
    public function __construct(private readonly Google2FA $google2fa = new Google2FA) {}

    /** Genera (o reutiliza, si aún no se confirmó) el secreto del usuario y devuelve los datos para configurarlo. */
    public function prepararConfiguracion(User $user): array
    {
        if (! $user->two_factor_secret || $user->two_factor_confirmado_at) {
            $user->forceFill(['two_factor_secret' => $this->google2fa->generateSecretKey(32), 'two_factor_confirmado_at' => null])->save();
        }

        return [
            'secreto' => $user->two_factor_secret,
            'otpauth' => $this->google2fa->getQRCodeUrl(config('jcb.seguridad.emisor_dos_pasos'), $user->email, $user->two_factor_secret),
        ];
    }

    /**
     * Verifica el código (E11): tras N fallos seguidos se bloquea el usuario un tiempo y se anulan sus tokens temporales;
     * un código ya aceptado no se acepta otra vez (se guarda el último paso de tiempo usado).
     */
    public function verificar(User $user, string $codigo): bool
    {
        $clave = 'dos-pasos:'.$user->id;
        $max = (int) config('jcb.seguridad.dos_pasos_max_intentos', 5);
        if (RateLimiter::tooManyAttempts($clave, $max)) {
            throw new HttpResponseException(response()->json(['message' => 'Demasiados códigos incorrectos. Espera '.ceil(RateLimiter::availableIn($clave) / 60).' minutos e ingresa de nuevo.'], 429));
        }
        $codigo = preg_replace('/\s+/', '', $codigo);
        $paso = $user->two_factor_secret && preg_match('/^\d{6}$/', $codigo)
            ? $this->google2fa->verifyKeyNewer($user->two_factor_secret, $codigo, $user->two_factor_ultimo_paso, 1)
            : false;
        if ($paso === false) {
            RateLimiter::hit($clave, (int) config('jcb.seguridad.dos_pasos_bloqueo_minutos', 15) * 60);
            if (RateLimiter::attempts($clave) >= $max) {
                $user->tokens()->where('name', 'dos-pasos')->delete();
            }

            return false;
        }
        RateLimiter::clear($clave);
        $user->forceFill(['two_factor_ultimo_paso' => $paso === true ? $this->google2fa->getTimestamp() : $paso])->save();

        return true;
    }

    public function confirmar(User $user): void
    {
        $user->forceFill(['two_factor_confirmado_at' => now()])->save();
    }

    public function desactivar(User $user): void
    {
        $user->forceFill(['two_factor_secret' => null, 'two_factor_confirmado_at' => null])->save();
    }
}
