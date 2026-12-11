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
    public function __construct(private readonly PushService $push) {}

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
        ])->values();
    }

    public function guardarPreferencias(User $user, array $preferencias): void
    {
        foreach ($preferencias as $p) {
            PreferenciaNotificacion::updateOrCreate(
                ['user_id' => $user->id, 'evento' => $p['evento']],
                ['app' => (bool) $p['app'], 'correo' => (bool) $p['correo']]
            );
        }
    }

    /**
     * Envía un aviso a uno o varios usuarios, según sus preferencias.
     * Los eventos sin preferencia configurable (null) siempre se muestran en la app.
     *
     * @param  User|iterable<User>  $usuarios
     */
    public function enviar(User|iterable $usuarios, ?string $evento, string $texto, ?string $enlace = null): void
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
                $user->notify(new AvisoCorreo($texto, $enlace));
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
