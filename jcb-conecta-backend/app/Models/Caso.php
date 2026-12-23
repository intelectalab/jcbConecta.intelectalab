<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\RegistraAutor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Caso de postventa (P-57): reclamo, devolución o cancelación de una orden, con área responsable,
 * plazo en días hábiles (P-60) y mensajes entre las partes y JCB. Reemplaza a las incidencias de la Fase 1.
 */
class Caso extends Model
{
    use BorradoLogicoEnCascada, RegistraAutor;

    public const RECLAMO = 'Reclamo';
    public const DEVOLUCION = 'Devolución';
    public const CANCELACION = 'Cancelación';
    public const TIPOS = [self::RECLAMO, self::DEVOLUCION, self::CANCELACION];

    /** D-27: sobre qué es el caso y su prioridad. */
    public const ASUNTOS = ['Calidad de la mercadería', 'Cantidad incompleta', 'Producto dañado', 'Producto distinto al pedido', 'Demora', 'Pagos', 'Otro'];
    public const PRIORIDADES = ['Baja', 'Media', 'Alta'];

    public const ABIERTO = 'Abierto';
    public const EN_ANALISIS = 'En análisis';
    public const RESUELTO = 'Resuelto';
    public const RECHAZADO = 'Rechazado';
    public const ESTADOS = [self::ABIERTO, self::EN_ANALISIS, self::RESUELTO, self::RECHAZADO];
    /** Estados en curso: cuentan como reclamo abierto (riesgo, alertas, indicadores). */
    public const EN_CURSO = [self::ABIERTO, self::EN_ANALISIS];

    /** Parámetro de Configuración con el plazo de respuesta de cada tipo (días hábiles). */
    public const PLAZO = [self::RECLAMO => 'caso_plazo_reclamo', self::DEVOLUCION => 'caso_plazo_devolucion', self::CANCELACION => 'caso_plazo_cancelacion'];

    /** Área (rol interno) responsable por defecto de cada tipo. */
    public const AREA = [self::RECLAMO => 'comercial', self::DEVOLUCION => 'almacen', self::CANCELACION => 'comercial'];

    protected $table = 'casos';

    protected array $relacionesEnCascada = ['mensajes'];

    protected $fillable = ['codigo', 'tipo', 'asunto', 'prioridad', 'cantidad_afectada', 'orden_id', 'comprador_id', 'fabricante_id', 'abierto_por', 'user_id', 'motivo', 'area_rol_id',
        'plazo_at', 'estado', 'fabricante_acepta', 'fabricante_respuesta_at', 'resolucion', 'resuelto_por', 'resuelto_at', 'monto_reembolso'];

    protected function casts(): array
    {
        return ['plazo_at' => 'date', 'fabricante_acepta' => 'boolean', 'fabricante_respuesta_at' => 'datetime', 'resuelto_at' => 'datetime',
            'monto_reembolso' => 'decimal:2'];
    }

    public function orden(): BelongsTo
    {
        return $this->belongsTo(Orden::class);
    }

    public function comprador(): BelongsTo
    {
        return $this->belongsTo(Comprador::class);
    }

    public function fabricante(): BelongsTo
    {
        return $this->belongsTo(Fabricante::class);
    }

    public function area(): BelongsTo
    {
        return $this->belongsTo(Rol::class, 'area_rol_id');
    }

    public function autor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function mensajes(): HasMany
    {
        return $this->hasMany(CasoMensaje::class)->orderBy('id');
    }

    public function enCurso(): bool
    {
        return in_array($this->estado, self::EN_CURSO, true);
    }

    public function vencido(): bool
    {
        return $this->enCurso() && $this->plazo_at->lt(today());
    }

    /** P-58: con la producción iniciada, la cancelación necesita que el fabricante acepte. */
    public function requiereFabricante(): bool
    {
        return $this->tipo === self::CANCELACION && $this->orden->hito_actual >= 2;
    }

    public function getTituloPapeleraAttribute(): string
    {
        return "{$this->codigo} · {$this->tipo}";
    }
}
