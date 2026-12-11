<?php

namespace App\Services;

use App\Models\Anticipo;
use App\Models\Orden;
use Illuminate\Support\Collection;

/**
 * Indicadores (regla 5): cada uno tiene su regla aquí y una sola consulta, para que el panel
 * y el módulo de detalle den el mismo número.
 */
class IndicadoresService
{
    public function __construct(private readonly RiesgoService $riesgo) {}

    /**
     * Indicadores de órdenes sobre un conjunto de órdenes (con hitos y casos cargados). Las canceladas no cuentan (P-58):
     *  - Valor en curso: suma del total del comprador de las órdenes no entregadas (etapa < 6);
     *    para el fabricante, suma del valor de su mercadería.
     *  - Atrasadas: no entregadas con más de N días (riesgo_dias_atraso) de atraso sobre la fecha plan del siguiente hito (P-22).
     *  - Entregadas: etapa 6.
     *  - Con reclamo: al menos un caso en curso (P-57).
     */
    public function ordenes(Collection $ordenes, string $campoValor = 'total_comprador'): array
    {
        $ordenes = $ordenes->whereNull('cancelada_at');
        $activas = $ordenes->filter(fn (Orden $o) => $o->hito_actual < 6);

        return [
            'valor_en_curso' => round($activas->sum(fn ($o) => (float) $o->{$campoValor}), 2),
            'activas' => $activas->count(),
            'atrasadas' => $activas->filter(fn ($o) => $this->riesgo->de($o)['tipo'] === 'atrasada')->count(),
            'entregadas' => $ordenes->where('hito_actual', 6)->count(),
            'con_reclamo' => $ordenes->filter(fn ($o) => $o->tieneCasoEnCurso())->count(),
        ];
    }

    /**
     * Indicadores de ADVANCE CONTROL (sumas de montos):
     *  - Por verificar: Pendiente + En verificación.  - Disponibles: Confirmado (sin orden).
     *  - Comprometidos: Comprometido.  - Aplicados: Aplicado (órdenes entregadas).
     */
    public function anticipos(?int $compradorId = null): array
    {
        $suma = fn (array $estados) => round((float) Anticipo::whereIn('estado', $estados)
            ->when($compradorId, fn ($q) => $q->where('comprador_id', $compradorId))->sum('monto'), 2);

        return [
            'por_verificar' => $suma([Anticipo::PENDIENTE, Anticipo::EN_VERIFICACION]),
            'disponibles' => $suma([Anticipo::CONFIRMADO]),
            'comprometidos' => $suma([Anticipo::COMPROMETIDO]),
            'aplicados' => $suma([Anticipo::APLICADO]),
        ];
    }

    /**
     * Recepción e inspección sobre un conjunto de órdenes:
     *  - Por recibir: despachadas desde Gamarra (etapa 4).  - En almacén: recibidas en JCB (etapa 5).
     *  - Entregadas: etapa 6.  - Con observaciones: recepciones registradas "Con observaciones".
     */
    public function recepcion(Collection $ordenes): array
    {
        return [
            'por_recibir' => $ordenes->where('hito_actual', 4)->count(),
            'en_almacen' => $ordenes->where('hito_actual', 5)->count(),
            'entregadas' => $ordenes->where('hito_actual', 6)->count(),
            'con_observaciones' => $ordenes->filter(fn ($o) => $o->recepcion?->estado === \App\Models\Recepcion::CON_OBSERVACIONES)->count(),
        ];
    }

    /**
     * Almacén sobre las órdenes con movimientos (con movimientos cargados):
     *  - Unidades en almacén: suma de (ingresos - salidas) por orden.
     *  - Órdenes con mercadería: órdenes con saldo mayor a 0.
     *  - Movimientos: ingresos + salidas aplicados (se informan por separado). Ajustes y reversos cuentan en el saldo (F2-3).
     */
    public function almacen(Collection $ordenes): array
    {
        $movs = $ordenes->flatMap->movimientos->where('estado', \App\Models\AlmacenMovimiento::APLICADO);

        return [
            'unidades' => (int) $ordenes->sum(fn ($o) => $o->saldoAlmacen()),
            'ordenes_con_mercaderia' => $ordenes->filter(fn ($o) => $o->saldoAlmacen() > 0)->count(),
            'ingresos' => $movs->where('tipo', \App\Models\AlmacenMovimiento::INGRESO)->count(),
            'salidas' => $movs->where('tipo', \App\Models\AlmacenMovimiento::SALIDA)->count(),
        ];
    }

    /**
     * Pagos al fabricante sobre las órdenes con hito 1 o más (con pagos cargados):
     *  - Pagado a fabricantes: suma de los pagos registrados.
     *  - Saldo por pagar: suma de (valor de la mercadería - pagado), sin negativos.
     *  - Órdenes en trading (B) e intermediación (A): conteo por modalidad.
     */
    public function pagosFabricante(Collection $ordenes): array
    {
        return [
            'pagado' => round((float) $ordenes->sum(fn ($o) => $o->pagadoFabricante()), 2),
            'saldo' => round((float) $ordenes->sum(fn ($o) => $o->saldoFabricante()), 2),
            'ordenes_b' => $ordenes->where('modalidad', 'B')->count(),
            'ordenes_a' => $ordenes->where('modalidad', 'A')->count(),
        ];
    }

    /**
     * Capacidad del fabricante: unidades en producción (órdenes en etapas 1 a 4) frente a la capacidad mensual de su plan.
     * Uso = unidades en producción / capacidad x 100 (sin capacidad definida, el uso es null).
     */
    public function capacidad(Collection $ordenes, ?int $capacidad): array
    {
        $enProduccion = (int) $ordenes->filter(fn ($o) => $o->hito_actual >= 1 && $o->hito_actual <= 4)->sum('cantidad');

        $uso = $capacidad ? (int) round($enProduccion / $capacidad * 100) : null;

        return ['en_produccion' => $enProduccion, 'capacidad' => $capacidad, 'uso' => $uso, 'nivel' => \App\Support\Reglas::nivelCapacidad($uso)];
    }
}
