<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\RegistraAutor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Pago de JCB al fabricante por una orden (JCB paga el valor de la mercadería en ambas modalidades, P-02). */
class PagoFabricante extends Model
{
    use BorradoLogicoEnCascada, RegistraAutor;

    /** Documentos que exige cada modalidad (prototipo). */
    public const DOCUMENTOS = [
        'A' => ['Contrato de intermediación', 'Factura del fabricante al comprador', 'Detalle de comisión y servicios de JCB'],
        'B' => ['Factura del fabricante a JCB', 'Factura de exportación de JCB al comprador', 'Registro de compra, costo y venta'],
    ];

    protected $table = 'pagos_fabricante';

    protected $fillable = ['orden_id', 'fecha', 'monto', 'referencia', 'concepto', 'comprobante_ruta', 'comprobante_mime', 'comprobante_nombre'];

    protected function casts(): array
    {
        return ['fecha' => 'date', 'monto' => 'decimal:2'];
    }

    public function orden(): BelongsTo
    {
        return $this->belongsTo(Orden::class);
    }

    /** Un pago registrado es un registro económico cerrado. */
    public function motivoNoBorrable(): ?string
    {
        return 'Los pagos registrados no se pueden eliminar.';
    }
}
