<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Copia por correo de un aviso de la plataforma. */
class AvisoCorreo extends Notification
{
    public function __construct(public readonly string $texto, public readonly ?string $enlace = null) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $mensaje = (new MailMessage)->subject(config('app.name').': '.mb_substr($this->texto, 0, 80))
            ->greeting('Hola, '.$notifiable->name)
            ->line($this->texto);
        if ($this->enlace) {
            $base = rtrim(explode(',', config('jcb.frontend_url'))[0], '/');
            $mensaje->action('Ver en '.config('app.name'), $base.$this->enlace);
        }

        return $mensaje;
    }
}
