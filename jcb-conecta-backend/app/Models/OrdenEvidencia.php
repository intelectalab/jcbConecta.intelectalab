<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;

class OrdenEvidencia extends Model
{
    use BorradoLogicoEnCascada;

    protected $table = 'orden_evidencias';

    protected $fillable = ['orden_id', 'hito', 'tipo', 'ruta', 'mime', 'nombre_original', 'user_id'];
}
