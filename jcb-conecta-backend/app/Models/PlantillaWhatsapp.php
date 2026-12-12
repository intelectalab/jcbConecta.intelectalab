<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Plantilla de WhatsApp de un evento de aviso (F2-6, D-19). El texto admite {nombre} y {aviso}. */
class PlantillaWhatsapp extends Model
{
    protected $table = 'plantillas_whatsapp';

    protected $fillable = ['evento', 'nombre_meta', 'idioma', 'texto', 'activo', 'updated_by'];

    protected function casts(): array
    {
        return ['activo' => 'boolean'];
    }

    /** Texto con los datos del mensaje. */
    public function componer(string $nombre, string $aviso): string
    {
        return strtr($this->texto, ['{nombre}' => $nombre, '{aviso}' => $aviso]);
    }
}
