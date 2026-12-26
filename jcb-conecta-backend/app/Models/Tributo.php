<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** D-36 (V9): impuesto de Perú o Venezuela que JCB define en Configuración. No se borra: se desactiva. */
class Tributo extends Model
{
    public const PAISES = ['Perú', 'Venezuela'];

    /** Sobre qué se calcula cada uno. */
    public const BASES = [
        'mercaderia' => 'Valor de la mercadería',
        'cif' => 'Valor en aduana (mercadería, flete y seguro)',
        'cif_tributos' => 'Valor en aduana más los tributos anteriores del país',
    ];

    protected $table = 'tributos';

    protected $fillable = ['pais', 'nombre', 'tasa', 'base', 'nota', 'activo', 'orden'];

    protected function casts(): array
    {
        return ['tasa' => 'decimal:3', 'activo' => 'boolean', 'orden' => 'integer'];
    }
}
