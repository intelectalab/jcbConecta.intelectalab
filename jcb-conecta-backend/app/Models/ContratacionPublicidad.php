<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Espacio de publicidad contratado por un fabricante (P-48, D-12). Vence solo al terminar los días. */
class ContratacionPublicidad extends Model
{
    use BorradoLogicoEnCascada;

    public const SOLICITADO = 'Solicitado';
    public const APROBADO = 'Aprobado';
    public const ACTIVO = 'Activo';
    public const VENCIDO = 'Vencido';
    public const RECHAZADO = 'Rechazado';
    public const CANCELADO = 'Cancelado';
    public const ESTADOS = [self::SOLICITADO, self::APROBADO, self::ACTIVO, self::VENCIDO, self::RECHAZADO, self::CANCELADO];

    /** Estados que ocupan cupo en sus fechas. */
    public const OCUPAN = [self::APROBADO, self::ACTIVO];

    protected $table = 'contrataciones_publicidad';

    protected $fillable = ['codigo', 'espacio_id', 'fabricante_id', 'categoria_id', 'desde', 'hasta', 'dias', 'precio_dia', 'cobro_id',
        'estado', 'orden', 'nota', 'solicitado_por', 'resuelto_por', 'resuelto_at'];

    protected function casts(): array
    {
        return ['desde' => 'date', 'hasta' => 'date', 'dias' => 'integer', 'precio_dia' => 'decimal:2', 'orden' => 'integer',
            'resuelto_at' => 'datetime'];
    }

    public function espacio(): BelongsTo
    {
        return $this->belongsTo(EspacioPublicidad::class, 'espacio_id');
    }

    public function fabricante(): BelongsTo
    {
        return $this->belongsTo(Fabricante::class)->withTrashed();
    }

    public function categoria(): BelongsTo
    {
        return $this->belongsTo(Categoria::class);
    }

    public function cobro(): BelongsTo
    {
        return $this->belongsTo(Cobro::class);
    }

    /** Aprobadas que están en sus fechas hoy (o en la fecha dada). */
    public function scopeVigentes(Builder $q, ?CarbonInterface $dia = null): Builder
    {
        $dia ??= today();

        return $q->whereIn('estado', self::OCUPAN)->whereDate('desde', '<=', $dia)->whereDate('hasta', '>=', $dia);
    }

    /** Estado según las fechas: una aprobada pasa sola a Activo y luego a Vencido (D-12). */
    public function estadoVigente(): string
    {
        if (! in_array($this->estado, self::OCUPAN, true)) {
            return $this->estado;
        }
        if ($this->hasta->lt(today())) {
            return self::VENCIDO;
        }

        return $this->desde->lte(today()) ? self::ACTIVO : self::APROBADO;
    }

    /** Las contrataciones no se borran: se cancelan o se rechazan. */
    public function motivoNoBorrable(): ?string
    {
        return 'Las contrataciones de publicidad no se eliminan: se cancelan o se rechazan.';
    }
}
