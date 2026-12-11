<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Tramo del tracking de una vía (P-56), configurable en Configuración. «Entregado al comprador» es fijo y no se guarda aquí. */
class TramoExportacion extends Model
{
    public const ENTREGADO = 'Entregado al comprador';

    protected $table = 'tramos_exportacion';

    protected $fillable = ['via', 'nombre', 'activo', 'orden'];

    protected function casts(): array
    {
        return ['activo' => 'boolean', 'orden' => 'integer'];
    }

    /** Lista de tramos activos de la vía, con el tramo final fijo. */
    public static function deVia(string $via): array
    {
        return [...static::where('via', $via)->where('activo', true)->orderBy('orden')->orderBy('id')->pluck('nombre')->all(), self::ENTREGADO];
    }
}
