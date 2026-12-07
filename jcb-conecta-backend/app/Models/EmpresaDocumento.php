<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\RegistraAutor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/** Documento de verificación de una empresa. El archivo vive en el disco privado. */
class EmpresaDocumento extends Model
{
    use BorradoLogicoEnCascada, RegistraAutor;

    public const PENDIENTE = 'Pendiente';
    public const VERIFICADO = 'Verificado';

    protected $table = 'empresa_documentos';

    protected $fillable = ['documentable_type', 'documentable_id', 'tipo_documento_id', 'ruta', 'nombre_original', 'mime',
        'tamano', 'estado', 'verificado_por', 'verificado_at'];

    protected function casts(): array
    {
        return ['verificado_at' => 'datetime', 'tamano' => 'integer'];
    }

    public function documentable(): MorphTo
    {
        return $this->morphTo();
    }

    public function tipo(): BelongsTo
    {
        return $this->belongsTo(TipoDocumento::class, 'tipo_documento_id');
    }

    /** Papelera (E33): nombre y empresa que se muestran. */
    public function getTituloPapeleraAttribute(): string
    {
        return "{$this->tipo?->nombre}: {$this->nombre_original}";
    }

    public function getEmpresaPapeleraAttribute(): ?string
    {
        // Con la relación ya cargada (Papelera la carga de una vez) no hay consulta; si la empresa está borrada, se busca aparte.
        $empresa = $this->relationLoaded('documentable') ? $this->documentable : null;

        return ($empresa ?? $this->documentable()->withTrashed()->first())?->razon_social;
    }

    /** Papelera (E33): un documento reemplazado vuelve solo si la empresa no tiene otro vigente del mismo tipo. */
    public function motivoNoRestaurable(): ?string
    {
        $empresa = $this->documentable()->withTrashed()->first();

        return match (true) {
            ! $empresa || $empresa->trashed() => 'Restaura primero la empresa.',
            $empresa->documentos()->where('tipo_documento_id', $this->tipo_documento_id)->exists() => 'La empresa ya tiene un documento vigente de este tipo.',
            default => null,
        };
    }
}
