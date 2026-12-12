<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/** Cobro de membresía o de publicidad por transferencia con voucher (F2-5, D-6). La tarjeta llega con la pasarela (P-43). */
class Cobro extends Model
{
    use BorradoLogicoEnCascada;

    public const PENDIENTE = 'Pendiente';
    public const APROBADO = 'Aprobado';
    public const RECHAZADO = 'Rechazado';
    public const ANULADO = 'Anulado';
    public const ESTADOS = [self::PENDIENTE, self::APROBADO, self::RECHAZADO, self::ANULADO];

    public const MEMBRESIA = 'membresia';
    public const PUBLICIDAD = 'publicidad';

    protected $table = 'cobros';

    protected $fillable = ['codigo', 'empresa_type', 'empresa_id', 'concepto', 'plan_id', 'plan_actual_id', 'meses', 'precio', 'cupon_id',
        'descuento', 'monto', 'moneda', 'tipo_cambio', 'monto_moneda', 'medio', 'estado', 'referencia', 'fecha_pago', 'comprobante_ruta',
        'comprobante_mime', 'comprobante_nombre', 'pasarela_id', 'nota', 'vigente_desde', 'vigente_hasta', 'solicitado_por', 'resuelto_por',
        'resuelto_at', 'solicitud_plan_id'];

    protected function casts(): array
    {
        return ['precio' => 'decimal:2', 'descuento' => 'decimal:2', 'monto' => 'decimal:2', 'tipo_cambio' => 'decimal:4',
            'monto_moneda' => 'decimal:2', 'meses' => 'integer', 'fecha_pago' => 'date', 'vigente_desde' => 'date',
            'vigente_hasta' => 'date', 'resuelto_at' => 'datetime'];
    }

    public function empresa(): MorphTo
    {
        return $this->morphTo();
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(Plan::class);
    }

    public function planActual(): BelongsTo
    {
        return $this->belongsTo(Plan::class, 'plan_actual_id');
    }

    public function cupon(): BelongsTo
    {
        return $this->belongsTo(Cupon::class)->withTrashed();
    }

    public function contratacion(): HasOne
    {
        return $this->hasOne(ContratacionPublicidad::class);
    }

    public function solicitadoPor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'solicitado_por');
    }

    public function resueltoPor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'resuelto_por');
    }

    /** Los cobros son registro de dinero: no se borran, se anulan o se rechazan. */
    public function motivoNoBorrable(): ?string
    {
        return 'Los cobros no se eliminan: se anulan o se rechazan.';
    }
}
