<?php

namespace App\Services;

use App\Models\Consentimiento;
use App\Models\MensajeWhatsapp;
use App\Models\PlantillaWhatsapp;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

/**
 * WhatsApp Business (F2-6, P-50, D-19 a D-21): un mensaje por evento de aviso, con la plantilla del evento,
 * solo a quien registró su número y aceptó recibir mensajes. Sin la cuenta de Meta funciona en modo «prueba».
 */
class WhatsAppService
{
    public const FORMATO = '/^\+[1-9]\d{7,14}$/';

    public function modo(): string
    {
        return (string) config('services.whatsapp.modo', 'prueba');
    }

    /** ¿Están el token y el número de Meta? (para el modo «meta»). */
    public function configurado(): bool
    {
        return filled(config('services.whatsapp.token')) && filled(config('services.whatsapp.numero_id'));
    }

    public static function normalizar(string $numero): string
    {
        $n = preg_replace('/[^\d+]/', '', trim($numero));

        return str_starts_with($n, '00') ? '+'.substr($n, 2) : $n;
    }

    /** Opt-in (D-20): guarda el número y la aceptación con fecha e IP. */
    public function aceptar(User $user, string $numero, ?string $ip): void
    {
        $numero = self::normalizar($numero);
        if (! preg_match(self::FORMATO, $numero)) {
            throw ValidationException::withMessages(['numero' => 'Escribe el número con el código de país, por ejemplo +58 412 1234567.']);
        }
        $user->forceFill(['whatsapp' => $numero, 'whatsapp_aceptado_at' => now()])->save();
        Consentimiento::updateOrCreate(['user_id' => $user->id, 'documento' => 'whatsapp', 'version' => $numero], ['aceptado_at' => now(), 'ip' => $ip]);
    }

    public function retirar(User $user): void
    {
        $user->forceFill(['whatsapp' => null, 'whatsapp_aceptado_at' => null])->save();
    }

    /** Aviso por WhatsApp si el evento tiene plantilla activa, el usuario aceptó y eligió ese evento. */
    public function avisar(User $user, string $evento, string $aviso): void
    {
        if ($this->modo() === 'apagado' || ! $user->whatsapp || ! $user->whatsapp_aceptado_at) {
            return;
        }
        $plantilla = PlantillaWhatsapp::where('evento', $evento)->where('activo', true)->first();
        if (! $plantilla) {
            return;
        }
        $this->enviar($user->whatsapp, $plantilla, strtok((string) $user->name, ' ') ?: (string) $user->name, $aviso, $user);
    }

    /** Envía (o simula, en modo prueba) un mensaje con la plantilla y lo registra en el historial. */
    public function enviar(string $telefono, PlantillaWhatsapp $p, string $nombre, string $aviso, ?User $user = null, bool $prueba = false, ?User $actor = null): ?MensajeWhatsapp
    {
        $datos = ['user_id' => $user?->id, 'telefono' => $telefono, 'evento' => $p->evento, 'texto' => mb_substr($p->componer($nombre, $aviso), 0, 1200),
            'prueba' => $prueba, 'enviado_por' => $actor?->id];
        if ($this->modo() === 'apagado') {
            return null;
        }
        if ($this->modo() !== 'meta') {
            return MensajeWhatsapp::create($datos + ['estado' => MensajeWhatsapp::SIMULADO]);
        }
        if (! $this->configurado()) {
            return MensajeWhatsapp::create($datos + ['estado' => MensajeWhatsapp::FALLIDO, 'error' => 'Faltan WHATSAPP_TOKEN o WHATSAPP_NUMERO_ID en el servidor.']);
        }
        // Se envía después de responder al usuario, igual que el push (sin worker de colas).
        $mensaje = MensajeWhatsapp::create($datos + ['estado' => MensajeWhatsapp::FALLIDO, 'error' => 'Enviando…']);
        \Illuminate\Support\defer(fn () => $this->enviarMeta($mensaje, $p, $nombre, $aviso));

        return $mensaje;
    }

    /** Cloud API de Meta: mensaje de plantilla con dos parámetros ({nombre} y {aviso}). */
    public function enviarMeta(MensajeWhatsapp $m, PlantillaWhatsapp $p, string $nombre, string $aviso): void
    {
        try {
            $r = Http::withToken(config('services.whatsapp.token'))->timeout(15)
                ->post('https://graph.facebook.com/'.config('services.whatsapp.version').'/'.config('services.whatsapp.numero_id').'/messages', [
                    'messaging_product' => 'whatsapp',
                    'to' => ltrim($m->telefono, '+'),
                    'type' => 'template',
                    'template' => [
                        'name' => $p->nombre_meta,
                        'language' => ['code' => $p->idioma],
                        'components' => [['type' => 'body', 'parameters' => [
                            ['type' => 'text', 'text' => $nombre], ['type' => 'text', 'text' => $aviso],
                        ]]],
                    ],
                ]);
            $r->successful()
                ? $m->update(['estado' => MensajeWhatsapp::ENVIADO, 'error' => null, 'id_meta' => $r->json('messages.0.id')])
                : $m->update(['estado' => MensajeWhatsapp::FALLIDO, 'error' => mb_substr((string) ($r->json('error.message') ?? $r->body()), 0, 500)]);
        } catch (\Throwable $e) {
            Log::warning('WhatsApp: '.$e->getMessage());
            $m->update(['estado' => MensajeWhatsapp::FALLIDO, 'error' => mb_substr($e->getMessage(), 0, 500)]);
        }
    }
}
