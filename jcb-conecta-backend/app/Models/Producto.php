<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\RegistraAutor;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Producto extends Model
{
    use BorradoLogicoEnCascada, RegistraAutor;

    /** Catálogo único de estados (etiquetas del prototipo). */
    public const EN_REVISION = 'En revisión';
    public const PUBLICADO = 'Publicado';
    public const RECHAZADO = 'Rechazado';
    public const PAUSADO = 'Pausado';
    public const ESTADOS = [self::PUBLICADO, self::EN_REVISION, self::PAUSADO, self::RECHAZADO];

    public const MAX_IMAGENES = 4;

    protected $table = 'productos';

    protected $fillable = ['fabricante_id', 'categoria_id', 'nombre', 'precio_unitario', 'precio_incluye_impuesto', 'moneda',
        'pedido_minimo', 'tallas', 'video_ruta', 'video_mime', 'video_duracion_segundos', 'composicion', 'gramaje', 'tejido',
        'cuidado', 'capacidad_mensual', 'dias_produccion', 'estado', 'motivo_rechazo', 'publicado_at'];

    protected array $relacionesEnCascada = ['imagenes', 'variantes'];

    protected function casts(): array
    {
        return [
            'precio_unitario' => 'decimal:2',
            'precio_incluye_impuesto' => 'boolean',
            'pedido_minimo' => 'integer',
            'video_duracion_segundos' => 'integer',
            'capacidad_mensual' => 'integer',
            'dias_produccion' => 'integer',
            'publicado_at' => 'datetime',
        ];
    }

    public function fabricante(): BelongsTo
    {
        return $this->belongsTo(Fabricante::class);
    }

    public function categoria(): BelongsTo
    {
        return $this->belongsTo(Categoria::class);
    }

    public function imagenes(): HasMany
    {
        return $this->hasMany(ProductoImagen::class)->orderBy('orden');
    }

    public function variantes(): HasMany
    {
        // Orden de carga: así colores y tallas se muestran como los ingresó el fabricante (S, M, L…).
        return $this->hasMany(ProductoVariante::class)->orderBy('id');
    }

    public function favoritoDe(): BelongsToMany
    {
        return $this->belongsToMany(Comprador::class, 'favoritos')->withTimestamps();
    }

    public function cotizaciones(): HasMany
    {
        return $this->hasMany(Cotizacion::class);
    }

    /** No se borra si tiene órdenes (documento cerrado) o cotizaciones en curso: se puede pausar. */
    public function motivoNoBorrable(): ?string
    {
        if (Orden::where('producto_id', $this->id)->exists()) {
            return 'El producto tiene órdenes: no se puede eliminar. Puedes pausarlo.';
        }
        if ($this->cotizaciones()->whereIn('estado', [Cotizacion::SOLICITADA, Cotizacion::RESPONDIDA])->exists()) {
            return 'El producto tiene cotizaciones en curso: no se puede eliminar. Puedes pausarlo.';
        }

        return null;
    }

    /** Visible en el catálogo: publicado y de un fabricante aprobado. */
    public function scopeVisibles(Builder $q): Builder
    {
        return $q->where('productos.estado', self::PUBLICADO)
            ->whereHas('fabricante', fn ($f) => $f->where('estado', Fabricante::APROBADO));
    }

    public function esVisible(): bool
    {
        return $this->estado === self::PUBLICADO && $this->fabricante?->estado === Fabricante::APROBADO;
    }

    /** Pausar desde Publicado o En revisión; reactivar un pausado lo devuelve a revisión (prototipo). */
    public function estadoAlAlternarPausa(): ?string
    {
        return match ($this->estado) {
            self::PAUSADO => self::EN_REVISION,
            self::PUBLICADO, self::EN_REVISION => self::PAUSADO,
            default => null,
        };
    }

    /** Precio sin impuesto (regla 7: se muestra siempre así). */
    public function precioSinImpuesto(float $tasa): float
    {
        return \App\Support\Impuesto::sinImpuesto($this->precio_unitario, $this->precio_incluye_impuesto, $tasa);
    }
}
