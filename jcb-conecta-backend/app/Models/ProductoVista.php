<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProductoVista extends Model
{
    protected $table = 'producto_vistas';

    public $timestamps = false;

    protected $fillable = ['producto_id', 'comprador_id', 'fecha'];
}
