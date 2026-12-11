<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Teléfono con la app que recibe notificaciones push (APP-7). Se borra al cerrar su sesión. */
class Dispositivo extends Model
{
    protected $table = 'dispositivos';

    protected $fillable = ['user_id', 'token_acceso_id', 'token_push', 'plataforma'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
