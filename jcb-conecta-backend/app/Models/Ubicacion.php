<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Ubicación del almacén de JCB (A-01 … Zona de despacho). */
class Ubicacion extends Model
{
    protected $table = 'ubicaciones';

    protected $fillable = ['codigo', 'es_despacho', 'activa', 'orden'];

    protected function casts(): array
    {
        return ['es_despacho' => 'boolean', 'activa' => 'boolean'];
    }

    public static function despacho(): self
    {
        return static::where('es_despacho', true)->firstOrFail();
    }
}
