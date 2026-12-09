<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\RegistraAutor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Ajuste al saldo del fabricante (P-51): suma (+) o descuenta (−) por diferencias, calidad, devoluciones o penalidades.
 * Solo cuenta cuando lo aprueba alguien con nivel «Aprobar» en Pagos que no lo haya solicitado (P-47).
 */
class AjusteFabricante extends Model
{
    use BorradoLogicoEnCascada, RegistraAutor;

    public const MOTIVOS = ['Diferencia de cantidad', 'Calidad', 'Devolución', 'Penalidad', 'Otro'];

    public const MANUAL = 'Manual';
    public const RECLAMO = 'Reclamo';
    public const INSPECCION = 'Inspección';

    public const SOLICITADO = 'Solicitado';
    public const APROBADO = 'Aprobado';
    public const RECHAZADO = 'Rechazado';
    public const ESTADOS = [self::SOLICITADO, self::APROBADO, self::RECHAZADO];

    protected $table = 'ajustes_fabricante';

    protected $fillable = ['codigo', 'orden_id', 'monto', 'motivo', 'detalle', 'origen', 'caso_id', 'estado', 'solicitado_por', 'decidido_por',
        'decidido_at', 'motivo_rechazo'];

    protected function casts(): array
    {
        return ['monto' => 'decimal:2', 'decidido_at' => 'datetime'];
    }

    public function orden(): BelongsTo
    {
        return $this->belongsTo(Orden::class);
    }

    public function caso(): BelongsTo
    {
        return $this->belongsTo(Caso::class);
    }

    public function solicitante(): BelongsTo
    {
        return $this->belongsTo(User::class, 'solicitado_por');
    }

    public function decisor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'decidido_por');
    }

    public function motivoNoBorrable(): ?string
    {
        return 'Los ajustes no se eliminan: se rechazan.';
    }
}
