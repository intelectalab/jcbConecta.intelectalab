<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Documento de exportación subido a un consolidado (archivo privado, P-56). Uno por tipo: subir otro lo reemplaza. */
class DocumentoExportacion extends Model
{
    protected $table = 'documentos_exportacion';

    protected $fillable = ['consolidado_id', 'tipo', 'numero', 'fecha', 'ruta', 'mime', 'nombre', 'subido_por'];

    protected function casts(): array
    {
        return ['fecha' => 'date'];
    }

    public function subidor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'subido_por');
    }
}
