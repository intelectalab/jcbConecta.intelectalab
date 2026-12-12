<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Espacio de publicidad (P-48, D-11): banner del catálogo, destacado por categoría o primeros resultados de búsqueda. */
class EspacioPublicidad extends Model
{
    public const BANNER = 'banner';
    public const CATEGORIA = 'categoria';
    public const BUSQUEDA = 'busqueda';

    public const DIAS = [7, 15, 30];

    protected $table = 'espacios_publicidad';

    protected $fillable = ['nombre', 'descripcion', 'cupos', 'precio_dia', 'activo', 'updated_by'];

    protected function casts(): array
    {
        return ['cupos' => 'integer', 'precio_dia' => 'decimal:2', 'activo' => 'boolean'];
    }

    public function contrataciones(): HasMany
    {
        return $this->hasMany(ContratacionPublicidad::class, 'espacio_id');
    }
}
