<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** D-35 (V7): producto en el carrito del comprador. Se borra de verdad: al enviarlo queda la cotización. */
class CarritoItem extends Model
{
    protected $table = 'carrito_items';

    protected $fillable = ['comprador_id', 'producto_id', 'cantidad', 'variantes', 'indicaciones', 'solicita_muestra', 'agregado_por'];

    protected function casts(): array
    {
        return ['cantidad' => 'integer', 'variantes' => 'array', 'solicita_muestra' => 'boolean'];
    }

    public function producto(): BelongsTo
    {
        return $this->belongsTo(Producto::class)->withTrashed();
    }
}
