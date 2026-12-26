<?php

namespace App\Services;

use App\Models\Orden;
use App\Models\Tributo;

/**
 * D-36 (V9): estimado de los impuestos de Perú y Venezuela con las tasas que define JCB. Es informativo: no cambia el total
 * de la orden ni lo que se paga a JCB. Sin tasas activas no hay estimado.
 */
class TributoService
{
    public function __construct(private readonly ConfiguracionService $config) {}

    /** Peso, flete y seguro referenciales (parámetros de costeo). */
    public function logistica(int $cantidad, float $valor): array
    {
        $kg = round($cantidad * (float) $this->config->valor('costeo_kg_prenda', 0.28), 2);

        return ['kg' => $kg, 'flete' => round($kg * (float) $this->config->valor('costeo_flete_kg', 4.2), 2),
            'seguro' => round($valor * (float) $this->config->valor('costeo_seguro_pct', 0.5) / 100, 2)];
    }

    /** Estimado para una compra. $valor: lo que factura la mercadería (en B, el precio de reventa de JCB). */
    public function estimar(float $valor, int $cantidad): ?array
    {
        $tributos = Tributo::where('activo', true)->whereNotNull('tasa')->orderBy('pais')->orderBy('orden')->orderBy('id')->get();
        if ($tributos->isEmpty() || $valor <= 0) {
            return null;
        }
        $l = $this->logistica($cantidad, $valor);
        $cif = round($valor + $l['flete'] + $l['seguro'], 2);
        $previos = [];
        $lineas = [];
        foreach ($tributos as $t) {
            $base = match ($t->base) {
                'mercaderia' => $valor,
                'cif' => $cif,
                default => round($cif + ($previos[$t->pais] ?? 0), 2),
            };
            $monto = round($base * (float) $t->tasa / 100, 2);
            $previos[$t->pais] = round(($previos[$t->pais] ?? 0) + $monto, 2);
            $lineas[] = ['pais' => $t->pais, 'nombre' => $t->nombre, 'tasa' => (float) $t->tasa, 'base' => $base, 'sobre' => Tributo::BASES[$t->base], 'monto' => $monto];
        }

        return ['mercaderia' => round($valor, 2), 'flete' => $l['flete'], 'seguro' => $l['seguro'], 'valor_aduana' => $cif, 'lineas' => $lineas,
            'total' => round(array_sum(array_column($lineas, 'monto')), 2)];
    }

    /** En A la comisión de JCB es un servicio y no entra al valor de la mercadería; en B el comprador compra a JCB. */
    public function deOrden(Orden $o): ?array
    {
        return $o->estaCancelada() ? null : $this->estimar((float) ($o->modalidad === 'B' ? $o->total_comprador : $o->valor_mercaderia), $o->cantidad);
    }
}
