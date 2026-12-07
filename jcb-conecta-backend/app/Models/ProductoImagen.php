<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProductoImagen extends Model
{
    use BorradoLogicoEnCascada;

    protected $table = 'producto_imagenes';

    protected $fillable = ['producto_id', 'ruta', 'mime', 'orden'];

    /**
     * Papelera: si al restaurar su posición ya la ocupa otra foto vigente, pasa al final.
     * Así no hay dos fotos "principales". Al restaurar el producto entero, las posiciones originales no chocan y se conservan.
     */
    protected static function booted(): void
    {
        static::restoring(function (ProductoImagen $img) {
            $vigentes = static::where('producto_id', $img->producto_id);
            if ((clone $vigentes)->where('orden', $img->orden)->exists()) {
                $img->orden = (int) $vigentes->max('orden') + 1;
            }
        });
    }

    public function producto(): BelongsTo
    {
        return $this->belongsTo(Producto::class)->withTrashed();
    }

    /** Papelera (E33): nombre que se muestra. */
    public function getTituloPapeleraAttribute(): string
    {
        return "Foto {$this->orden} de «{$this->producto?->nombre}»";
    }

    /** Papelera (E33): la foto vuelve solo si su producto está activo y tiene lugar (máximo de fotos). */
    public function motivoNoRestaurable(): ?string
    {
        return match (true) {
            ! $this->producto || $this->producto->trashed() => 'Restaura primero el producto.',
            $this->producto->imagenes()->count() >= Producto::MAX_IMAGENES => 'El producto ya tiene '.Producto::MAX_IMAGENES.' fotos. Quita una antes de restaurar esta.',
            default => null,
        };
    }
}
