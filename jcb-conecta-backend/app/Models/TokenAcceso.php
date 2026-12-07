<?php

namespace App\Models;

use Laravel\Sanctum\PersonalAccessToken;

/** Token de Sanctum con datos de sesión (actividad, IP y dispositivo). */
class TokenAcceso extends PersonalAccessToken
{
    protected $table = 'personal_access_tokens';

    protected function casts(): array
    {
        return parent::casts() + ['actividad_at' => 'datetime'];
    }
}
