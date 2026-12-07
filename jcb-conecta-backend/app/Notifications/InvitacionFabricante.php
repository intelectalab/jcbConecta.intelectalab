<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Invitación de JCB a un fabricante para que complete su registro. */
class InvitacionFabricante extends Notification
{
    public function __construct(public readonly string $nombre, public readonly string $token, public readonly int $dias) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function url(): string
    {
        return rtrim(explode(',', config('jcb.frontend_url'))[0], '/').'/registro?invitacion='.$this->token;
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Invitación a '.config('app.name'))
            ->greeting('Hola, '.$this->nombre)
            ->line('JCB te invita a unirte a '.config('app.name').' como fabricante verificado de Gamarra.')
            ->line('Completa tus datos y adjunta tus documentos. JCB evaluará tu ingreso.')
            ->action('Completar registro', $this->url())
            ->line("La invitación vence en {$this->dias} días.");
    }
}
