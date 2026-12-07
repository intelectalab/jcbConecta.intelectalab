<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OrdenHito extends Model
{
    protected $table = 'orden_hitos';

    protected $fillable = ['orden_id', 'numero', 'fecha_plan', 'fecha_real', 'registrado_por'];

    protected function casts(): array
    {
        return ['numero' => 'integer', 'fecha_plan' => 'date', 'fecha_real' => 'datetime'];
    }
}
