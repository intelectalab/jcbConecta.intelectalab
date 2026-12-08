<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\RegistraAutor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Anticipo (ADVANCE CONTROL). Un anticipo se compromete a una sola orden. */
class Anticipo extends Model
{
    use BorradoLogicoEnCascada, RegistraAutor;

    /** Catálogo único de estados (prototipo). */
    public const PENDIENTE = 'Pendiente';
    public const EN_VERIFICACION = 'En verificación';
    public const CONFIRMADO = 'Confirmado';
    public const COMPROMETIDO = 'Comprometido';
    public const APLICADO = 'Aplicado';
    public const REEMBOLSADO = 'Reembolsado';
    public const CERRADO = 'Cerrado';
    public const ESTADOS = [self::PENDIENTE, self::EN_VERIFICACION, self::CONFIRMADO, self::COMPROMETIDO, self::APLICADO, self::REEMBOLSADO, self::CERRADO];

    /**
     * Acciones de JCB: acción => [estado de origen, estado destino, etiqueta].
     * "Aplicado" no es manual: lo pone la orden al llegar a "Entregado al comprador" (P-07).
     */
    public const ACCIONES = [
        'verificar' => [self::PENDIENTE, self::EN_VERIFICACION, 'Verificar pago'],
        'confirmar' => [self::EN_VERIFICACION, self::CONFIRMADO, 'Confirmar'],
        'vincular' => [self::CONFIRMADO, self::COMPROMETIDO, 'Vincular a orden'],
        'reembolsar' => [self::CONFIRMADO, self::REEMBOLSADO, 'Reembolsar'],
        'cerrar_aplicado' => [self::APLICADO, self::CERRADO, 'Cerrar'],
        'cerrar_reembolsado' => [self::REEMBOLSADO, self::CERRADO, 'Cerrar'],
    ];

    /** P-47: acciones que exigen el nivel «Aprobar» en ADVANCE CONTROL. */
    public const ACCIONES_APROBAR = ['reembolsar'];

    /** Estados que cuentan como dinero recibido y válido (estado de cuenta, cobertura). */
    public const VALIDOS = [self::CONFIRMADO, self::COMPROMETIDO, self::APLICADO];

    protected $table = 'anticipos';

    protected $fillable = ['codigo', 'comprador_id', 'orden_id', 'orden_sugerida_id', 'monto', 'monto_reembolsado', 'moneda', 'referencia', 'fecha_pago',
        'comprobante_ruta', 'comprobante_mime', 'comprobante_nombre', 'estado'];

    protected function casts(): array
    {
        return ['monto' => 'decimal:2', 'monto_reembolsado' => 'decimal:2', 'fecha_pago' => 'date'];
    }

    /** E12: el anticipo cubre lo que pide la condición de pago de la orden (con tolerancia de medio centavo). */
    public function cubre(Orden $o): bool
    {
        return (float) $this->monto + 0.005 >= $o->anticipoSugerido();
    }

    public function comprador(): BelongsTo
    {
        return $this->belongsTo(Comprador::class);
    }

    public function orden(): BelongsTo
    {
        return $this->belongsTo(Orden::class);
    }

    public function ordenSugerida(): BelongsTo
    {
        return $this->belongsTo(Orden::class, 'orden_sugerida_id');
    }

    /** Acciones disponibles para el estado actual: [clave => etiqueta]. */
    public function accionesDisponibles(): array
    {
        return collect(self::ACCIONES)->filter(fn ($a) => $a[0] === $this->estado)->map(fn ($a) => $a[2])->all();
    }

    /** No se borra si ya está comprometido o aplicado a una orden (documento cerrado). */
    public function motivoNoBorrable(): ?string
    {
        return $this->orden_id ? 'El anticipo está vinculado a una orden.' : null;
    }
}
