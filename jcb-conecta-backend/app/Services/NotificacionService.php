<?php

namespace App\Services;

use App\Models\Notificacion;
use App\Models\PreferenciaNotificacion;
use App\Models\Rol;
use App\Models\User;
use App\Notifications\AvisoCorreo;
use Illuminate\Support\Collection;

class NotificacionService
{
    public function __construct(private readonly PushService $push, private readonly WhatsAppService $whatsapp) {}

    /** Eventos configurables con sus etiquetas. */
    public function eventos(): array
    {
        return config('notificaciones.eventos');
    }

    /** Preferencias del usuario (con valores por defecto para los eventos sin registro). */
    public function preferencias(User $user): Collection
    {
        $guardadas = $user->preferenciasNotificacion()->get()->keyBy('evento');

        return collect($this->eventos())->map(fn ($etiqueta, $evento) => [
            'evento' => $evento,
            'etiqueta' => $etiqueta,
            'app' => $guardadas[$evento]->app ?? true,
            'correo' => $guardadas[$evento]->correo ?? true,
            'whatsapp' => $guardadas[$evento]->whatsapp ?? false,
        ])->values();
    }

    public function guardarPreferencias(User $user, array $preferencias): void
    {
        foreach ($preferencias as $p) {
            PreferenciaNotificacion::updateOrCreate(
                ['user_id' => $user->id, 'evento' => $p['evento']],
                ['app' => (bool) $p['app'], 'correo' => (bool) $p['correo']] + (array_key_exists('whatsapp', $p) ? ['whatsapp' => (bool) $p['whatsapp']] : [])
            );
        }
    }

    /**
     * Envía un aviso a uno o varios usuarios, según sus preferencias.
     * Los eventos sin preferencia configurable (null) siempre se muestran en la app.
     *
     * $enlaceCorreo: otra dirección solo para el correo (por ejemplo, el enlace de pago de la membresía, D-37).
     *
     * @param  User|iterable<User>  $usuarios
     */
    public function enviar(User|iterable $usuarios, ?string $evento, string $texto, ?string $enlace = null, ?string $enlaceCorreo = null): void
    {
        $usuarios = $usuarios instanceof User ? [$usuarios] : $usuarios;
        foreach ($usuarios as $user) {
            $pref = $evento ? $user->preferenciasNotificacion()->where('evento', $evento)->first() : null;
            if ($pref?->app ?? true) {
                $n = Notificacion::create(['user_id' => $user->id, 'evento' => $evento, 'texto' => $texto, 'enlace' => $enlace]);
                // APP-7: el mismo aviso llega como notificación push a los teléfonos con la app (preferencia «En la app»).
                $this->push->enviar($user, $texto, $enlace, $n->id);
            }
            if ($evento && ($pref?->correo ?? true)) {
                $user->notify(new AvisoCorreo($texto, $enlaceCorreo ?? $enlace));
            }
            // F2-6 (D-19, D-20): por WhatsApp solo si el usuario lo eligió para este evento (apagado por defecto).
            if ($evento && ($pref?->whatsapp ?? false)) {
                $this->whatsapp->avisar($user, $evento, $texto);
            }
        }
    }

    /** Aviso en la app al personal activo de JCB que tiene acceso a un módulo. */
    public function aModulo(string $modulo, string $texto, ?string $enlace = null): void
    {
        $usuarios = User::where('activo', true)
            ->whereHas('rol', fn ($q) => $q->where('tipo', Rol::TIPO_INTERNO)
                ->whereHas('modulos', fn ($m) => $m->where('modulos.clave', $modulo)))
            ->get();
        $this->enviar($usuarios, null, $texto, $enlace);
    }

    /** Últimas notificaciones del usuario y cantidad de no leídas (campana). */
    public function bandeja(User $user, int $limite = 50): array
    {
        return [
            'no_leidas' => $user->notificaciones()->whereNull('leida_at')->count(),
            'items' => $user->notificaciones()->latest('id')->limit($limite)->get(['id', 'texto', 'enlace', 'leida_at', 'created_at']),
        ];
    }

    public function marcarTodasLeidas(User $user): void
    {
        $user->notificaciones()->whereNull('leida_at')->update(['leida_at' => now()]);
    }
}
