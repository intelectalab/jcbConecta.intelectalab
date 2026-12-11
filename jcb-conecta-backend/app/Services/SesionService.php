<?php

namespace App\Services;

use App\Models\TokenAcceso;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/** Tokens de acceso como "sesiones": creación, listado, cierre e inactividad. */
class SesionService
{
    public const HABILIDAD_ACCESO = 'acceso';
    public const HABILIDAD_DOS_PASOS = 'dos-pasos';

    /** Crea un token de acceso completo (con vencimiento) y registra el ingreso. */
    public function crearAcceso(User $user, Request $request): string
    {
        $vence = now()->addMinutes((int) config('sanctum.expiration'));
        $nuevo = $user->createToken('acceso', [self::HABILIDAD_ACCESO], $vence);
        $nuevo->accessToken->forceFill([
            'actividad_at' => now(),
            'ip' => $request->ip(),
            'dispositivo' => $this->dispositivo($request->userAgent()),
        ])->save();
        $user->forceFill(['ultimo_acceso_at' => now()])->save();

        return $nuevo->plainTextToken;
    }

    /** Token de corta duración que solo sirve para completar la verificación en dos pasos. */
    public function crearTemporal(User $user): string
    {
        return $user->createToken('dos-pasos', [self::HABILIDAD_DOS_PASOS],
            now()->addMinutes(config('jcb.seguridad.token_temporal_minutos')))->plainTextToken;
    }

    public function activas(User $user, ?int $actualId): Collection
    {
        return TokenAcceso::where('tokenable_type', $user->getMorphClass())
            ->where('tokenable_id', $user->id)
            ->where('name', 'acceso')
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->orderByDesc('actividad_at')
            ->get()
            ->map(fn (TokenAcceso $t) => [
                'id' => $t->id,
                'dispositivo' => $t->dispositivo ?? 'Dispositivo desconocido',
                'ip' => $t->ip,
                'actividad_at' => $t->actividad_at,
                'actual' => $t->id === $actualId,
            ]);
    }

    public function cerrar(User $user, int $tokenId): bool
    {
        return (bool) TokenAcceso::where('tokenable_type', $user->getMorphClass())
            ->where('tokenable_id', $user->id)->whereKey($tokenId)->delete();
    }

    public function cerrarTodas(User $user, ?int $exceptoId = null): void
    {
        $user->tokens()->when($exceptoId, fn ($q) => $q->whereKeyNot($exceptoId))->delete();
    }

    /** Descripción breve del navegador y sistema a partir del user agent. */
    public function dispositivo(?string $ua): string
    {
        if (! $ua) {
            return 'Dispositivo desconocido';
        }
        $navegador = match (true) {
            // La app móvil se identifica con «JCBConectaApp/versión (sistema)».
            str_contains($ua, 'JCBConectaApp') => 'App JCB CONECTA',
            str_contains($ua, 'Edg/') => 'Edge',
            str_contains($ua, 'OPR/') => 'Opera',
            str_contains($ua, 'Firefox/') => 'Firefox',
            str_contains($ua, 'Chrome/') => 'Chrome',
            str_contains($ua, 'Safari/') => 'Safari',
            default => 'Navegador',
        };
        $sistema = match (true) {
            str_contains($ua, 'Android') => 'Android',
            str_contains($ua, 'iPhone'), str_contains($ua, 'iPad') => 'iOS',
            str_contains($ua, 'Windows') => 'Windows',
            str_contains($ua, 'Mac OS') => 'macOS',
            str_contains($ua, 'Linux') => 'Linux',
            default => 'otro sistema',
        };

        return "{$navegador} · {$sistema}";
    }
}
