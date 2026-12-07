<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;

class ProductoVariante extends Model
{
    use BorradoLogicoEnCascada;

    protected $table = 'producto_variantes';

    protected $fillable = ['producto_id', 'color', 'talla', 'stock'];

    protected function casts(): array
    {
        return ['stock' => 'integer'];
    }

    public function producto(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(Producto::class)->withTrashed();
    }

    /** Papelera (E33): nombre que se muestra. */
    public function getTituloPapeleraAttribute(): string
    {
        return "{$this->color} / {$this->talla} de «{$this->producto?->nombre}»";
    }

    /** Papelera (E33): no se restaura si el producto está borrado o ya tiene esa combinación de color y talla. */
    public function motivoNoRestaurable(): ?string
    {
        return match (true) {
            ! $this->producto || $this->producto->trashed() => 'Restaura primero el producto.',
            static::where('producto_id', $this->producto_id)->where('color', $this->color)->where('talla', $this->talla)->exists()
                => "El producto ya tiene la variante {$this->color} / {$this->talla}.",
            default => null,
        };
    }
}
