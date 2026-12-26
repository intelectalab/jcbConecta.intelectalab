<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\RegistraAutor;
use App\Support\Formato;
use App\Support\Reglas;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

/** Orden de compra: se crea al aceptar una cotización y se sigue con los hitos TRADE PROTECT. */
class Orden extends Model
{
    use BorradoLogicoEnCascada, RegistraAutor;

    public const MODALIDADES = ['A' => 'A · Intermediación', 'B' => 'B · Trading'];

    /** Etapas: 0 = Pendiente de anticipo; 1 a 6 = hitos TRADE PROTECT (nombres únicos, P-12 y P-13). */
    public const ETAPAS = ['Pendiente de anticipo', 'Anticipo confirmado', 'Producción iniciada', 'Control de calidad',
        'Despachado desde Gamarra', 'Recibido en JCB', 'Entregado al comprador'];

    /** Quién registra cada hito. 1: al vincular el anticipo; 5: al registrar la recepción (P-18). */
    public const RESPONSABLE = [1 => 'JCB', 2 => 'Fabricante', 3 => 'Fabricante', 4 => 'Fabricante', 5 => 'JCB', 6 => 'JCB'];

    /** Desfase de cada hito sobre un plazo de 24 días (se escala con el plazo de la orden). */
    public const DESFASES = [1 => 0, 2 => 3, 3 => 10, 4 => 14, 5 => 17, 6 => 24];

    /** Estado logístico según la etapa. */
    public const LOGISTICA = [0 => 'Pendiente de anticipo', 1 => 'En fabricante', 2 => 'En fabricante', 3 => 'En fabricante',
        4 => 'En tránsito a almacén JCB', 5 => 'Recibido en JCB · listo para envío', 6 => 'Entregado al comprador'];

    /** P-58: etapa que se muestra cuando la orden se canceló (no avanza más). */
    public const CANCELADA = 'Cancelada';

    /** Estados de cada hito en el expediente (E23). */
    public const HITO_COMPLETADO = 'Completado';

    public const HITO_EN_CURSO = 'En curso';

    public const HITO_PENDIENTE = 'Pendiente';

    /** Estados del saldo contra despacho (E23): pagado, por cobrar (desde el despacho, hito 4) o programado. */
    public const SALDO_PAGADO = 'Pagado';

    /** D-34: registrado por JCB y sin confirmar por otra persona. */
    public const SALDO_POR_CONFIRMAR = 'Por confirmar';

    public const SALDO_POR_COBRAR = 'Por cobrar';

    public const SALDO_PROGRAMADO = 'Programado';

    public const TERMINOS = [
        'El precio, la cantidad y el plazo acordados quedan fijos desde la aceptación.',
        'La modalidad comercial (A o B) queda bloqueada y no puede cambiarse.',
        'El anticipo se aplica a esta orden y se libera por hitos TRADE PROTECT.',
        'Cualquier diferencia de calidad o cantidad se reporta como incidencia dentro de las :horas horas de la recepción.',
        'El contacto comercial fuera de la plataforma está restringido durante la operación.',
    ];

    /** Plazo para reportar incidencias: el congelado al crear la orden (las órdenes sin él usan el vigente). */
    public function horasIncidencia(): int
    {
        return (int) ($this->horas_incidencia ?? Reglas::valor('incidencia_horas'));
    }

    /** Términos de la orden con su plazo de incidencias (E22): no cambian si después se modifica la configuración. */
    public function textosTerminos(): array
    {
        $horas = (string) $this->horasIncidencia();

        return array_map(fn ($t) => str_replace(':horas', $horas, $t), self::TERMINOS);
    }

    protected $table = 'ordenes';

    protected $fillable = ['codigo', 'cotizacion_id', 'comprador_id', 'fabricante_id', 'producto_id', 'cantidad', 'precio_unitario',
        'precio_incluye_impuesto', 'modalidad', 'porcentaje_jcb', 'valor_mercaderia', 'monto_jcb', 'total_comprador',
        'condicion_pago', 'incoterm', 'plazo_dias', 'horas_incidencia', 'hito_actual', 'cancelada_at', 'saldo_registrado_at', 'saldo_registrado_por', 'saldo_confirmado_por', 'saldo_pagado_at', 'saldo_monto', 'saldo_referencia', 'saldo_referencia_clave'];

    protected function casts(): array
    {
        return ['precio_unitario' => 'decimal:2', 'precio_incluye_impuesto' => 'boolean', 'porcentaje_jcb' => 'decimal:2',
            'valor_mercaderia' => 'decimal:2', 'monto_jcb' => 'decimal:2', 'total_comprador' => 'decimal:2', 'hito_actual' => 'integer', 'horas_incidencia' => 'integer', 'cancelada_at' => 'datetime',
            'saldo_registrado_at' => 'datetime', 'saldo_pagado_at' => 'datetime', 'saldo_monto' => 'decimal:2'];
    }

    /** Regla 6: al llegar a "Entregado al comprador", el anticipo comprometido pasa a "Aplicado" (P-07). */
    protected static function booted(): void
    {
        static::updated(function (Orden $o) {
            if ($o->wasChanged('hito_actual') && $o->hito_actual === 6) {
                $o->anticipo()->where('estado', Anticipo::COMPROMETIDO)->get()->each->update(['estado' => Anticipo::APLICADO]);
            }
        });
    }

    public function cotizacion(): BelongsTo
    {
        return $this->belongsTo(Cotizacion::class);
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

    public function anticipo(): HasOne
    {
        return $this->hasOne(Anticipo::class);
    }

    public function hitos(): HasMany
    {
        return $this->hasMany(OrdenHito::class)->orderBy('numero');
    }

    public function evidencias(): HasMany
    {
        return $this->hasMany(OrdenEvidencia::class)->orderBy('id');
    }

    public function terminos(): HasMany
    {
        return $this->hasMany(OrdenTermino::class);
    }

    /** P-58: órdenes no canceladas (las que cuentan en valores, carga y cronogramas). */
    public function scopeVigentes(Builder $q): Builder
    {
        return $q->whereNull('cancelada_at');
    }

    /** Casos de postventa (P-57): reclamos, devoluciones y cancelaciones. */
    public function casos(): HasMany
    {
        return $this->hasMany(Caso::class)->orderBy('id');
    }

    public function recepcion(): HasOne
    {
        return $this->hasOne(Recepcion::class);
    }

    public function calificacion(): HasOne
    {
        return $this->hasOne(Calificacion::class);
    }

    public function movimientos(): HasMany
    {
        return $this->hasMany(AlmacenMovimiento::class)->orderBy('id');
    }

    /** F2-4: consolidado de exportación en el que viaja la orden (uno como máximo). */
    public function consolidados(): BelongsToMany
    {
        return $this->belongsToMany(Consolidado::class, 'consolidado_orden')->withTimestamps();
    }

    public function consolidado(): ?Consolidado
    {
        return $this->consolidados->first();
    }

    public function envio(): HasOne
    {
        return $this->hasOne(Envio::class);
    }

    public function pagosFabricante(): HasMany
    {
        return $this->hasMany(PagoFabricante::class)->orderBy('fecha')->orderBy('id');
    }

    public function solicitudesPagoFabricante(): HasMany
    {
        return $this->hasMany(SolicitudPagoFabricante::class)->orderBy('id');
    }

    public function ajustesFabricante(): HasMany
    {
        return $this->hasMany(AjusteFabricante::class)->orderBy('id');
    }

    /** Cadena de compras y trading (solo modalidad B, 3.3). */
    public function ordenCompraNacional(): HasOne
    {
        return $this->hasOne(OrdenCompraNacional::class);
    }

    /**
     * Precio unitario sin impuesto, congelado con la orden (regla 7, P-03): sale del valor de la mercadería
     * calculado al aceptar, así no cambia si después se modifica la tasa de impuesto.
     */
    public function precioSinImpuesto(): float
    {
        return $this->cantidad > 0 ? round((float) $this->valor_mercaderia / $this->cantidad, 2) : 0.0;
    }

    /** Anticipo de la orden ya confirmado por JCB (0 si aún no lo está). */
    public function anticipoRecibido(): float
    {
        $a = $this->anticipo;

        return $a?->recibido() ? (float) $a->monto : 0.0;
    }

    /**
     * Saldo contra despacho: el recibido, si ya se registró; si no, el total menos el anticipo realmente pagado (E55) o,
     * mientras no haya anticipo, el de la condición de pago. Sin negativos: un pago de más es saldo a favor.
     */
    public function montoSaldo(): float
    {
        if ($this->saldo_pagado_at) {
            return (float) $this->saldo_monto;
        }

        return max(0, round((float) $this->total_comprador - ($this->anticipoRecibido() ?: $this->anticipoSugerido()), 2));
    }

    /** D-34: hay un pago del saldo registrado que otra persona debe confirmar. Aún no cuenta como cobrado. */
    public function saldoPorConfirmar(): bool
    {
        return $this->saldo_registrado_at !== null && $this->saldo_pagado_at === null;
    }

    /** D-34: por qué este usuario no puede registrar o confirmar el saldo (null si puede). Mismas reglas que un anticipo (D-31). */
    public function motivoNoPuedeSaldo(string $accion, User $user): ?string
    {
        if ($user->esAdministrador()) {
            return null;
        }
        $aprueba = $user->puede('advance', 'aprobar');

        return match (true) {
            ! $user->puede('advance', 'editar') => 'Tu nivel en ADVANCE CONTROL es solo de consulta.',
            $accion === 'registrar' => $aprueba ? 'El pago del saldo lo registra Finanzas; tú lo confirmas después.' : null,
            ! $aprueba => 'Confirmar o devolver el pago del saldo requiere el nivel «Aprobar» en ADVANCE CONTROL.',
            $this->saldo_registrado_por === $user->id => 'Registraste este pago: debe confirmarlo otra persona.',
            default => null,
        };
    }

    public function saldoRegistradoPor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'saldo_registrado_por');
    }

    /** Lo que el comprador ya pagó por esta orden: anticipo confirmado más el saldo registrado. */
    public function cobrado(): float
    {
        return round($this->anticipoRecibido() + ($this->saldo_pagado_at ? (float) $this->saldo_monto : 0), 2);
    }

    /** Lo que al comprador le falta pagar por esta orden. */
    public function pendienteComprador(): float
    {
        return max(0, round((float) $this->total_comprador - $this->cobrado(), 2));
    }

    /** E57: la mercadería no sale de JCB ni se entrega con saldo pendiente. */
    public function exigirSaldoPagado(string $campo): void
    {
        if ($this->pendienteComprador() > 0 && $this->saldoPorConfirmar()) {
            throw ValidationException::withMessages([$campo => "El pago del saldo de {$this->codigo} está por confirmar en ADVANCE CONTROL. Confírmalo antes de continuar."]);
        }
        if ($this->pendienteComprador() > 0) {
            throw ValidationException::withMessages([$campo => "La orden {$this->codigo} tiene un saldo pendiente de ".Formato::monto($this->pendienteComprador()).'. Registra su pago antes de continuar.']);
        }
    }

    /** Unidades en almacén: ingresos menos salidas (regla 4.4). Usa los movimientos cargados si los hay. */
    public function saldoAlmacen(): int
    {
        $m = $this->relationLoaded('movimientos') ? $this->movimientos : $this->movimientos()->get();

        return (int) $m->sum(fn (AlmacenMovimiento $x) => $x->efecto());
    }

    /** Pagado al fabricante. Usa los pagos cargados si los hay. */
    public function pagadoFabricante(): float
    {
        $p = $this->relationLoaded('pagosFabricante') ? $this->pagosFabricante : $this->pagosFabricante()->get();

        return round((float) $p->sum('monto'), 2);
    }

    /** Suma de los ajustes aprobados (+ suma al fabricante, − descuenta; P-51). */
    public function ajustesAprobados(): float
    {
        $a = $this->relationLoaded('ajustesFabricante') ? $this->ajustesFabricante : $this->ajustesFabricante()->get();

        return round((float) $a->where('estado', AjusteFabricante::APROBADO)->sum('monto'), 2);
    }

    /** Lo que se le debe al fabricante en total: valor de la mercadería ± ajustes aprobados (P-51, JCB paga el valor completo). */
    public function totalFabricante(): float
    {
        return round((float) $this->valor_mercaderia + $this->ajustesAprobados(), 2);
    }

    /**
     * Lo que JCB aún debe pagar al fabricante: valor ± ajustes − pagos, sin negativos (P-51).
     * Una orden cancelada no tiene saldo: se paga solo lo ya entregado (P-58).
     */
    public function saldoFabricante(): float
    {
        if ($this->estaCancelada()) {
            return 0.0;
        }

        return max(0, round($this->totalFabricante() - $this->pagadoFabricante(), 2));
    }

    /** Monto de las solicitudes de pago aún sin pagar (solicitadas o aprobadas). */
    public function comprometidoFabricante(): float
    {
        $s = $this->relationLoaded('solicitudesPagoFabricante') ? $this->solicitudesPagoFabricante : $this->solicitudesPagoFabricante()->get();

        return round((float) $s->whereIn('estado', SolicitudPagoFabricante::PENDIENTES)->sum('monto'), 2);
    }

    /** E53: lo que JCB puede pagar hoy al fabricante: su saldo, sin pasar de lo que el comprador ya pagó. */
    public function pagableFabricante(): float
    {
        return max(0, round(min($this->saldoFabricante(), $this->cobrado() - $this->pagadoFabricante()), 2));
    }

    /** Lo que todavía se puede pedir en una solicitud nueva: lo pagable menos lo ya solicitado. */
    public function disponibleParaSolicitar(): float
    {
        return max(0, round($this->pagableFabricante() - $this->comprometidoFabricante(), 2));
    }

    /** E54: por qué todavía no se le paga al fabricante (null si se puede). */
    public function motivoNoPagable(): ?string
    {
        return match (true) {
            $this->hito_actual < 1 => 'Se paga al fabricante desde «Anticipo confirmado».',
            ! $this->terminosCompletos() => 'Se paga al fabricante cuando él y el comprador aceptaron los términos de la orden.',
            $this->modalidad === 'B' && ! $this->ordenCompraNacional => 'En modalidad B, emite primero la orden de compra nacional al fabricante.',
            default => null,
        };
    }

    /** P-58: ¿tiene un reclamo, devolución o cancelación en curso? (requiere la relación casos cargada) */
    public function tieneCasoEnCurso(): bool
    {
        return $this->casos->contains(fn (Caso $c) => $c->enCurso());
    }

    public function estaCancelada(): bool
    {
        return $this->cancelada_at !== null;
    }

    /** P-58: una orden cancelada no admite más cambios. */
    public function exigirVigente(string $campo = 'orden'): void
    {
        if ($this->estaCancelada()) {
            throw ValidationException::withMessages([$campo => 'La orden está cancelada.']);
        }
    }

    public function etapa(): string
    {
        if ($this->cancelada_at) {
            return self::CANCELADA;
        }

        return self::ETAPAS[$this->hito_actual] ?? self::ETAPAS[0];
    }

    public function terminosCompletos(): bool
    {
        return ($this->relationLoaded('terminos') ? $this->terminos : $this->terminos())->count() === 2;
    }

    /** Porcentaje de anticipo que pide la condición de pago (P-06). */
    public function porcentajeAnticipo(): int
    {
        return preg_match('/^(\d+)\s*%/', (string) $this->condicion_pago, $m) ? (int) $m[1] : 100;
    }

    public function anticipoSugerido(): float
    {
        return round((float) $this->total_comprador * $this->porcentajeAnticipo() / 100, 2);
    }

    /** Crea el plan de hitos (fechas planificadas) a partir de la fecha de la orden y su plazo. */
    public function crearPlanHitos(): void
    {
        $escala = ($this->plazo_dias ?: 24) / 24;
        $inicio = Carbon::parse($this->created_at ?? now());
        foreach (self::DESFASES as $n => $d) {
            $this->hitos()->firstOrCreate(['numero' => $n], ['fecha_plan' => $inicio->copy()->addDays((int) round($d * $escala) + 2)->toDateString()]);
        }
    }

    /**
     * Montos de la orden según la modalidad (P-02):
     *  A · Intermediación: el comprador paga el valor de la mercadería + la comisión de JCB.
     *  B · Trading: JCB revende con su margen: precio al comprador = valor x (1 + margen).
     * En ambas JCB paga el valor de la mercadería al fabricante. Por eso el total es el mismo cálculo.
     */
    public static function calcularMontos(int $cantidad, float $precio, float $porcentaje): array
    {
        $valor = round($cantidad * $precio, 2);
        $jcb = round($valor * $porcentaje / 100, 2);

        return ['valor_mercaderia' => $valor, 'monto_jcb' => $jcb, 'total_comprador' => round($valor + $jcb, 2)];
    }

    /** Las órdenes no se borran (documento cerrado). */
    public function motivoNoBorrable(): ?string
    {
        return 'Las órdenes no se pueden eliminar.';
    }
}
