<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\RegistraAutor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Consolidado de exportación (F2-4, P-55): una expedición con órdenes recibidas en JCB del mismo destino y vía.
 * Avanza por tramos (P-56): el primer avance es la salida y el último, «Entregado al comprador».
 */
class Consolidado extends Model
{
    use BorradoLogicoEnCascada, RegistraAutor;

    public const EN_PREPARACION = 'En preparación';
    public const EN_TRANSITO = 'En tránsito';
    public const ENTREGADO = 'Entregado';
    public const ESTADOS = [self::EN_PREPARACION, self::EN_TRANSITO, self::ENTREGADO];

    /** Documentos de exportación (P-56): el packing list consolidado lo genera CONECTA; los demás se suben. */
    public const DOCUMENTOS = [
        'factura_exportacion' => 'Factura de exportación',
        'packing_list' => 'Packing list',
        'guia_nacional' => 'Guía de transporte nacional',
        'guia_internacional' => 'Guía aérea / conocimiento de embarque',
        'certificado_origen' => 'Certificado de origen',
    ];

    protected $table = 'consolidados';

    protected $fillable = ['codigo', 'via', 'destino', 'bultos', 'peso_kg', 'volumen_m3', 'transportista', 'guia', 'estado', 'tramos',
        'tramo_actual', 'observaciones'];

    protected function casts(): array
    {
        return ['tramos' => 'array', 'tramo_actual' => 'integer', 'bultos' => 'integer', 'peso_kg' => 'decimal:2', 'volumen_m3' => 'decimal:2'];
    }

    public function ordenes(): BelongsToMany
    {
        return $this->belongsToMany(Orden::class, 'consolidado_orden')->withTimestamps()->orderBy('ordenes.id');
    }

    public function historial(): HasMany
    {
        return $this->hasMany(ConsolidadoTramo::class)->orderBy('indice')->orderBy('id');
    }

    public function documentos(): HasMany
    {
        return $this->hasMany(DocumentoExportacion::class);
    }

    public function tramoActual(): string
    {
        return $this->tramos[$this->tramo_actual] ?? '';
    }

    public function ultimoTramo(): int
    {
        return count($this->tramos) - 1;
    }

    /** Solo se elimina mientras se prepara: después las órdenes ya salieron con él. */
    public function motivoNoBorrable(): ?string
    {
        return $this->estado === self::EN_PREPARACION ? null : 'El consolidado ya salió: no se puede eliminar.';
    }
}
