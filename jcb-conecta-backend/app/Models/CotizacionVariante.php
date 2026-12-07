<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;

class CotizacionVariante extends Model
{
    use BorradoLogicoEnCascada;

    protected $table = 'cotizacion_variantes';

    protected $fillable = ['cotizacion_id', 'color', 'talla', 'cantidad'];
}
