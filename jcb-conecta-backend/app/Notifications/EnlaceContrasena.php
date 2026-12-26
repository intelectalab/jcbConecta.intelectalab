<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Correo con enlace para crear (usuario nuevo) o recuperar la contraseña. */
class EnlaceContrasena extends Notification
{
    public const RECUPERAR = 'recuperar';

    public const CREAR = 'crear';

    public function __construct(public readonly string $token, public readonly string $tipo = self::RECUPERAR) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function url(object $notifiable): string
    {
        $base = rtrim(explode(',', config('jcb.frontend_url'))[0], '/');

        return $base.'/restablecer?'.http_build_query(['token' => $this->token, 'correo' => $notifiable->getEmailForPasswordReset()]);
    }

    public function toMail(object $notifiable): MailMessage
    {
        $minutos = config('auth.passwords.users.expire');
        $horas = intdiv(config('auth.passwords.creacion.expire'), 60);
        $mensaje = (new MailMessage)->greeting('Hola, '.$notifiable->name);

        if ($this->tipo === self::CREAR) {
            return $mensaje->subject('Tu acceso a '.config('app.name'))
                ->line('Se creó tu usuario en '.config('app.name').'. Crea tu contraseña para ingresar.')
                ->action('Crear contraseña', $this->url($notifiable))
                ->line("El enlace es personal y vence en {$horas} horas. Si vence, usa «¿Olvidaste tu contraseña?» en la pantalla de ingreso.");
        }

        return $mensaje->subject('Recuperar contraseña')
            ->line('Recibimos una solicitud para crear una contraseña nueva.')
            ->action('Crear contraseña nueva', $this->url($notifiable))
            ->line("El enlace vence en {$minutos} minutos. Si no lo solicitaste, ignora este correo.");
    }
}
