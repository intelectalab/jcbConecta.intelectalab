<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Consentimiento extends Model
{
    public const PRIVACIDAD = 'privacidad';
    public const TERMINOS = 'terminos';

    protected $table = 'consentimientos';

    protected $fillable = ['user_id', 'documento', 'version', 'aceptado_at', 'ip'];

    protected function casts(): array
    {
        return ['aceptado_at' => 'datetime'];
    }
}
