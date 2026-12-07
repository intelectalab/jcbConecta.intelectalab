<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OrdenTermino extends Model
{
    protected $table = 'orden_terminos';

    protected $fillable = ['orden_id', 'parte', 'user_id', 'aceptado_at', 'ip'];

    protected function casts(): array
    {
        return ['aceptado_at' => 'datetime'];
    }
}
