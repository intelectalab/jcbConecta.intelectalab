<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/** Plan de membresía de comprador o fabricante. Los límites nulos significan "sin límite". */
class Plan extends Model
{
    protected $table = 'planes';

    protected $fillable = ['precio_mensual', 'precio_incluye_impuesto', 'limite_cotizaciones_mes', 'limite_productos',
        'video_max_segundos', 'nivel_recomendacion', 'recomendaciones', 'capacidad_mensual', 'descripcion', 'updated_by'];

    protected function casts(): array
    {
        return [
            'precio_mensual' => 'decimal:2',
            'precio_incluye_impuesto' => 'boolean',
            'limite_cotizaciones_mes' => 'integer',
            'limite_productos' => 'integer',
            'video_max_segundos' => 'integer',
            'nivel_recomendacion' => 'integer',
            'capacidad_mensual' => 'integer',
        ];
    }

    public function scopeDeTipo(Builder $q, string $tipo): Builder
    {
        return $q->where('tipo', $tipo)->orderBy('orden');
    }

    /** Plan inicial de cada tipo (el de menor orden). */
    public static function inicial(string $tipo): self
    {
        return static::deTipo($tipo)->firstOrFail();
    }
}
