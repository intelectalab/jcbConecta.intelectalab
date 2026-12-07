<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TipoDocumento extends Model
{
    protected $table = 'tipos_documento';

    protected $fillable = ['clave', 'aplica_a', 'nombre', 'obligatorio_registro', 'orden'];

    protected function casts(): array
    {
        return ['obligatorio_registro' => 'boolean'];
    }
}
