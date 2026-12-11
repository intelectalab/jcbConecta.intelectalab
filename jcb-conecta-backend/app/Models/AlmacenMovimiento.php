<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Movimiento de almacén (Kardex, P-54): por orden, variante (color y talla) y lote (recepción).
 * Ingresos y salidas se aplican al registrarlos. Ajustes y reversos esperan la aprobación de alguien con nivel «Aprobar»
 * en Almacén que no los haya pedido (P-47). Ningún movimiento se borra: el reverso crea uno inverso.
 */
class AlmacenMovimiento extends Model
{
    use BorradoLogicoEnCascada;

    public const INGRESO = 'Ingreso';
    public const SALIDA = 'Salida a despacho';
    public const AJUSTE = 'Ajuste';
    public const REVERSO = 'Reverso';
    public const TIPOS = [self::INGRESO, self::SALIDA, self::AJUSTE, self::REVERSO];

    public const APLICADO = 'Aplicado';
    public const POR_APROBAR = 'Por aprobar';
    public const RECHAZADO = 'Rechazado';
    public const ESTADOS = [self::APLICADO, self::POR_APROBAR, self::RECHAZADO];

    /** Variante de las órdenes sin tallas ni colores. */
    public const SIN_VARIANTE = 'Sin variante';

    protected $table = 'almacen_movimientos';

    protected $fillable = ['codigo', 'orden_id', 'tipo', 'color', 'talla', 'recepcion_id', 'cantidad', 'signo', 'estado', 'ubicacion_id', 'detalle',
        'motivo', 'revierte_id', 'fecha', 'registrado_por', 'decidido_por', 'decidido_at', 'motivo_rechazo'];

    protected function casts(): array
    {
        return ['cantidad' => 'integer', 'signo' => 'integer', 'fecha' => 'date', 'decidido_at' => 'datetime'];
    }

    public function orden(): BelongsTo
    {
        return $this->belongsTo(Orden::class);
    }

    public function ubicacion(): BelongsTo
    {
        return $this->belongsTo(Ubicacion::class);
    }

    public function recepcion(): BelongsTo
    {
        return $this->belongsTo(Recepcion::class);
    }

    public function revierte(): BelongsTo
    {
        return $this->belongsTo(self::class, 'revierte_id');
    }

    public function registrador(): BelongsTo
    {
        return $this->belongsTo(User::class, 'registrado_por');
    }

    public function decisor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'decidido_por');
    }

    /** Movimientos de una variante (color y talla vacíos = sin variante). */
    public function scopeDeVariante(Builder $q, ?string $color, ?string $talla): Builder
    {
        return $q->where(fn ($w) => $color === null ? $w->whereNull('color') : $w->where('color', $color))
            ->where(fn ($w) => $talla === null ? $w->whereNull('talla') : $w->where('talla', $talla));
    }

    /** Unidades con signo: + entra, − sale. Solo cuenta en el saldo si está aplicado. */
    public function efecto(): int
    {
        return $this->estado === self::APLICADO ? $this->signo * $this->cantidad : 0;
    }

    /** Nombre de la variante para mostrar: «Azul · M» o «Sin variante». */
    public function variante(): string
    {
        return $this->color || $this->talla ? trim(($this->color ?? '').' · '.($this->talla ?? ''), ' ·') : self::SIN_VARIANTE;
    }

    /** Los movimientos son el registro de la mercadería: no se eliminan. */
    public function motivoNoBorrable(): ?string
    {
        return 'Los movimientos de almacén no se pueden eliminar.';
    }
}
