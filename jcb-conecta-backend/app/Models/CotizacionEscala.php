<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;

class CotizacionEscala extends Model
{
    use BorradoLogicoEnCascada;

    protected $table = 'cotizacion_escalas';

    protected $fillable = ['cotizacion_id', 'desde_cantidad', 'precio', 'precio_incluye_impuesto'];

    protected function casts(): array
    {
        return ['desde_cantidad' => 'integer', 'precio' => 'decimal:2', 'precio_incluye_impuesto' => 'boolean'];
    }

    /** Precio de la escala sin impuesto (regla 7). */
    public function precioSinImpuesto(): float
    {
        return \App\Support\Impuesto::sinImpuesto($this->precio, $this->precio_incluye_impuesto);
    }
}
