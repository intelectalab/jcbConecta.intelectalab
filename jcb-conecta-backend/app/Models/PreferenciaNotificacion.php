<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PreferenciaNotificacion extends Model
{
    protected $table = 'preferencias_notificacion';

    protected $fillable = ['user_id', 'evento', 'app', 'correo', 'whatsapp'];

    protected function casts(): array
    {
        return ['app' => 'boolean', 'correo' => 'boolean', 'whatsapp' => 'boolean'];
    }
}
