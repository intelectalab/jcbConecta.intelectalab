<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\RegistraAutor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Cadena de compras y trading de una orden en modalidad B (3.3): JCB compra al fabricante y vende al comprador.
 * Pasos: orden de compra nacional → pago al proveedor → propiedad de JCB → ingreso a inventario → factura de exportación.
 * El paso 2 se cumple solo, cuando el saldo del fabricante llega a cero; los demás los registra JCB con su documento.
 */
class OrdenCompraNacional extends Model
{
    use BorradoLogicoEnCascada, RegistraAutor;

    public const PASOS = [1 => 'Orden de compra nacional', 2 => 'Pago al proveedor', 3 => 'Propiedad de JCB', 4 => 'Ingreso a inventario',
        5 => 'Factura de exportación'];

    protected $table = 'ordenes_compra_nacionales';

    protected $fillable = ['codigo', 'orden_id', 'monto', 'emitida_por', 'emitida_at', 'factura_fabricante_numero', 'factura_fabricante_ruta',
        'factura_fabricante_mime', 'factura_fabricante_nombre', 'propiedad_por', 'propiedad_at', 'inventario_por', 'inventario_at',
        'factura_exportacion_numero', 'factura_exportacion_ruta', 'factura_exportacion_mime', 'factura_exportacion_nombre',
        'factura_exportacion_por', 'factura_exportacion_at'];

    protected function casts(): array
    {
        return ['monto' => 'decimal:2', 'emitida_at' => 'datetime', 'propiedad_at' => 'datetime', 'inventario_at' => 'datetime',
            'factura_exportacion_at' => 'datetime'];
    }

    public function orden(): BelongsTo
    {
        return $this->belongsTo(Orden::class);
    }

    public function motivoNoBorrable(): ?string
    {
        return 'La orden de compra nacional es parte del registro económico y no se elimina.';
    }
}
