<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Consentimiento extends Model
{
    public const PRIVACIDAD = 'privacidad';

    public const TERMINOS = 'terminos';

    /** D-32: declara que los datos y documentos del registro son verdaderos. */
    public const VERACIDAD = 'veracidad';

    protected $table = 'consentimientos';

    protected $fillable = ['user_id', 'documento', 'version', 'aceptado_at', 'ip'];

    protected function casts(): array
    {
        return ['aceptado_at' => 'datetime'];
    }
}
