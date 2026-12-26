<?php

namespace App\Services;

use App\Models\Dispositivo;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Notificaciones push a la app (APP-7, P-69) con Firebase Cloud Messaging (API HTTP v1).
 *
 * Modos (FCM_MODO):
 * - log: no llama a Firebase; escribe en el log lo que enviaría (desarrollo y pruebas).
 * - firebase: envía con la cuenta de servicio de FCM_CREDENCIALES (archivo JSON que se descarga de Firebase).
 * - apagado: no hace nada.
 *
 * Se envía después de responder al usuario (defer), así no hace falta un worker de colas.
 * Un error al enviar nunca rompe la acción que generó el aviso.
 */
class PushService
{
    private const ALCANCE = 'https://www.googleapis.com/auth/firebase.messaging';

    /** Envía el aviso a todos los teléfonos del usuario. */
    public function enviar(User $user, string $texto, ?string $enlace = null, ?int $notificacionId = null): void
    {
        // La app abre el módulo; el registro exacto (?abrir=) lo usa solo la web.
        $enlace = $enlace === null ? null : strtok($enlace, '?');
        $modo = config('services.fcm.modo');
        if ($modo === 'apagado') {
            return;
        }
        $dispositivos = Dispositivo::where('user_id', $user->id)->get();
        if ($dispositivos->isEmpty()) {
            return;
        }
        \Illuminate\Support\defer(function () use ($dispositivos, $texto, $enlace, $notificacionId, $modo) {
            foreach ($dispositivos as $d) {
                try {
                    $modo === 'firebase'
                        ? $this->enviarAFirebase($d, $texto, $enlace, $notificacionId)
                        : Log::info('Push (modo log)', ['dispositivo' => $d->id, 'plataforma' => $d->plataforma, 'texto' => $texto, 'enlace' => $enlace]);
                } catch (Throwable $e) {
                    Log::warning('No se pudo enviar la notificación push', ['dispositivo' => $d->id, 'error' => $e->getMessage()]);
                }
            }
        });
    }

    /** Mensaje de FCM: título, texto y el enlace del aviso para abrir el módulo al tocarlo. */
    public function mensaje(Dispositivo $d, string $texto, ?string $enlace, ?int $notificacionId): array
    {
        return ['message' => [
            'token' => $d->token_push,
            'notification' => ['title' => 'JCB CONECTA', 'body' => $texto],
            'data' => array_filter(['enlace' => $enlace, 'notificacion_id' => $notificacionId ? (string) $notificacionId : null]),
            'android' => ['priority' => 'high', 'notification' => ['channel_id' => 'avisos']],
            'apns' => ['payload' => ['aps' => ['sound' => 'default']]],
        ]];
    }

    private function enviarAFirebase(Dispositivo $d, string $texto, ?string $enlace, ?int $notificacionId): void
    {
        $cuenta = $this->cuentaDeServicio();
        $r = Http::withToken($this->tokenDeGoogle($cuenta))->timeout(10)
            ->post("https://fcm.googleapis.com/v1/projects/{$cuenta['project_id']}/messages:send", $this->mensaje($d, $texto, $enlace, $notificacionId));
        if ($r->successful()) {
            return;
        }
        // El teléfono desinstaló la app o el token ya no vale: se olvida el dispositivo.
        $codigo = $r->json('error.details.0.errorCode') ?? $r->json('error.status');
        if ($r->status() === 404 || in_array($codigo, ['UNREGISTERED', 'INVALID_ARGUMENT'], true)) {
            $d->delete();

            return;
        }
        Log::warning('Firebase rechazó la notificación push', ['dispositivo' => $d->id, 'estado' => $r->status(), 'respuesta' => $r->body()]);
    }

    /** @return array{project_id: string, client_email: string, private_key: string, token_uri: string} */
    private function cuentaDeServicio(): array
    {
        $ruta = (string) config('services.fcm.credenciales');
        $datos = is_file($ruta) ? json_decode((string) file_get_contents($ruta), true) : null;
        if (! is_array($datos) || empty($datos['project_id']) || empty($datos['client_email']) || empty($datos['private_key'])) {
            throw new \RuntimeException('Falta o no es válido el archivo de FCM_CREDENCIALES.');
        }

        return $datos + ['token_uri' => 'https://oauth2.googleapis.com/token'];
    }

    /** Token OAuth de Google para FCM (vale una hora; se guarda 55 minutos). */
    private function tokenDeGoogle(array $cuenta): string
    {
        return Cache::remember('fcm_token_'.md5($cuenta['client_email']), now()->addMinutes(55), function () use ($cuenta) {
            $b64 = fn (string $s) => rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
            $ahora = time();
            $cabecera = $b64(json_encode(['alg' => 'RS256', 'typ' => 'JWT']));
            $carga = $b64(json_encode(['iss' => $cuenta['client_email'], 'scope' => self::ALCANCE, 'aud' => $cuenta['token_uri'], 'iat' => $ahora, 'exp' => $ahora + 3600]));
            openssl_sign("{$cabecera}.{$carga}", $firma, $cuenta['private_key'], OPENSSL_ALGO_SHA256);
            $r = Http::asForm()->timeout(10)->post($cuenta['token_uri'], [
                'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                'assertion' => "{$cabecera}.{$carga}.".$b64($firma),
            ])->throw();

            return (string) $r->json('access_token');
        });
    }
}
