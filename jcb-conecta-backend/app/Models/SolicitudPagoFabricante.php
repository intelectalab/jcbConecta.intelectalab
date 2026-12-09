<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\RegistraAutor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Solicitud de pago al fabricante (3.2): Compras la crea, alguien con nivel «Aprobar» en Pagos la aprueba o la rechaza
 * (nunca quien la solicitó, P-47) y Finanzas registra el pago con su comprobante. Admite pagos parciales (P-51).
 */
class SolicitudPagoFabricante extends Model
{
    use BorradoLogicoEnCascada, RegistraAutor;

    public const ADELANTO = 'Adelanto al taller';
    public const SALDO = 'Saldo';
    public const CONCEPTOS = [self::ADELANTO, self::SALDO];

    public const SOLICITADO = 'Solicitado';
    public const APROBADO = 'Aprobado';
    public const RECHAZADO = 'Rechazado';
    public const PAGADO = 'Pagado';
    public const ESTADOS = [self::SOLICITADO, self::APROBADO, self::RECHAZADO, self::PAGADO];
    /** Comprometen el saldo: todavía no se pagan pero ya no se puede volver a pedir ese monto. */
    public const PENDIENTES = [self::SOLICITADO, self::APROBADO];

    protected $table = 'solicitudes_pago_fabricante';

    protected $fillable = ['codigo', 'orden_id', 'concepto', 'monto', 'nota', 'estado', 'solicitado_por', 'decidido_por', 'decidido_at',
        'motivo_rechazo', 'pago_fabricante_id'];

    protected function casts(): array
    {
        return ['monto' => 'decimal:2', 'decidido_at' => 'datetime'];
    }

    public function orden(): BelongsTo
    {
        return $this->belongsTo(Orden::class);
    }

    public function solicitante(): BelongsTo
    {
        return $this->belongsTo(User::class, 'solicitado_por');
    }

    public function decisor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'decidido_por');
    }

    public function pago(): BelongsTo
    {
        return $this->belongsTo(PagoFabricante::class, 'pago_fabricante_id');
    }

    public function pendiente(): bool
    {
        return in_array($this->estado, self::PENDIENTES, true);
    }

    /** Es un registro de control interno: no se borra, se rechaza. */
    public function motivoNoBorrable(): ?string
    {
        return 'Las solicitudes de pago no se eliminan: se rechazan.';
    }
}
