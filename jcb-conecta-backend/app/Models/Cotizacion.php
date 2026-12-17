<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\RegistraAutor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Cotizacion extends Model
{
    use BorradoLogicoEnCascada, RegistraAutor;

    /** Catálogo único de estados (prototipo + Vencida, aprobado en P-27). */
    public const SOLICITADA = 'Solicitada';
    public const RESPONDIDA = 'Respondida';
    public const ACEPTADA = 'Aceptada';
    public const RECHAZADA = 'Rechazada';
    public const VENCIDA = 'Vencida';
    /** E44 (D-25): anulada por JCB antes de tener orden. */
    public const ANULADA = 'Anulada';
    public const ESTADOS = [self::SOLICITADA, self::RESPONDIDA, self::ACEPTADA, self::RECHAZADA, self::VENCIDA, self::ANULADA];

    public const INCOTERMS = ['Puesto en almacén JCB Lima', 'FOB Callao', 'CIF La Guaira'];
    public const CONDICIONES_PAGO = ['50 % anticipo · 50 % contra despacho', '70 % anticipo · 30 % contra despacho', '100 % anticipo'];

    protected $table = 'cotizaciones';

    protected $fillable = ['codigo', 'comprador_id', 'fabricante_id', 'producto_id', 'cantidad', 'indicaciones', 'solicita_muestra',
        'incoterm', 'fecha_requerida', 'especificaciones', 'estado', 'precio_unitario', 'precio_incluye_impuesto', 'plazo_dias',
        'validez_dias', 'vence_el', 'condicion_pago', 'respondida_at', 'resuelta_at', 'solicitada_por', 'orden_origen_id', 'motivo_anulacion', 'anulada_por'];

    protected array $relacionesEnCascada = ['variantes', 'escalas', 'contraoferta', 'muestra'];

    protected function casts(): array
    {
        return [
            'cantidad' => 'integer', 'solicita_muestra' => 'boolean', 'fecha_requerida' => 'date', 'precio_unitario' => 'decimal:2',
            'precio_incluye_impuesto' => 'boolean', 'plazo_dias' => 'integer', 'validez_dias' => 'integer', 'vence_el' => 'date',
            'respondida_at' => 'datetime', 'resuelta_at' => 'datetime',
        ];
    }

    public function comprador(): BelongsTo
    {
        return $this->belongsTo(Comprador::class);
    }

    public function fabricante(): BelongsTo
    {
        return $this->belongsTo(Fabricante::class);
    }

    public function producto(): BelongsTo
    {
        return $this->belongsTo(Producto::class)->withTrashed();
    }

    public function variantes(): HasMany
    {
        return $this->hasMany(CotizacionVariante::class)->orderBy('id');
    }

    public function escalas(): HasMany
    {
        return $this->hasMany(CotizacionEscala::class)->orderBy('desde_cantidad');
    }

    public function contraoferta(): HasOne
    {
        return $this->hasOne(Contraoferta::class);
    }

    public function muestra(): HasOne
    {
        return $this->hasOne(Muestra::class);
    }

    public function orden(): HasOne
    {
        return $this->hasOne(Orden::class);
    }

    /** Precio por unidad sin impuesto (regla 7): base de los totales, las órdenes y lo que se muestra. */
    public function precioSinImpuesto(): ?float
    {
        return \App\Support\Impuesto::sinImpuesto($this->precio_unitario, $this->precio_incluye_impuesto);
    }

    public function total(): ?float
    {
        return $this->precio_unitario === null ? null : round($this->cantidad * $this->precioSinImpuesto(), 2);
    }

    public function estaVencida(): bool
    {
        return $this->estado === self::RESPONDIDA && $this->vence_el !== null && $this->vence_el->lt(today());
    }

    /** Motivo por el que el comprador aún no puede aceptar; null si puede. */
    public function motivoNoAceptable(): ?string
    {
        return match (true) {
            $this->estado !== self::RESPONDIDA => 'Solo se aceptan cotizaciones respondidas.',
            $this->estaVencida() => 'La oferta venció el '.$this->vence_el->format('d/m/Y').'. Solicita una nueva cotización.',
            $this->contraoferta?->estado === Contraoferta::PENDIENTE => 'Tienes una contraoferta pendiente: espera la respuesta del fabricante.',
            default => null,
        };
    }

    /** Precio de la escala que corresponde a una cantidad (la última cuyo mínimo no supera la cantidad). */
    public static function precioDeEscala(array $escalas, int $cantidad): float
    {
        $precio = $escalas[0]['precio'];
        foreach ($escalas as $e) {
            if ($cantidad >= $e['desde']) {
                $precio = $e['precio'];
            }
        }

        return (float) $precio;
    }
}
