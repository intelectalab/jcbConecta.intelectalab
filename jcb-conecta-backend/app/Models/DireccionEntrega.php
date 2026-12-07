<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\RegistraAutor;
use Illuminate\Database\Eloquent\Model;

class DireccionEntrega extends Model
{
    use BorradoLogicoEnCascada, RegistraAutor;

    protected $table = 'direcciones_entrega';

    protected $fillable = ['comprador_id', 'nombre', 'direccion', 'principal'];

    protected function casts(): array
    {
        return ['principal' => 'boolean'];
    }
}
