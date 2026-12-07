<?php

namespace App\Services;

use App\Models\Comprador;
use App\Models\Cotizacion;
use App\Models\Producto;
use Illuminate\Support\Collection;

/**
 * Puntaje de recomendación (regla del prototipo, una sola fuente para catálogo, recomendados y vista previa):
 *   100 x (Wcat x afinidad + Wplan x nivel/3 + Wcal x calificación/5 + Wnov x novedad) / suma de pesos
 *   afinidad = 1 si el comprador ya cotizó esa categoría, si no 0,35
 *   novedad  = 0,4 si el producto ya fue cotizado por alguien, si no 1
 *   calificación = promedio de estrellas del fabricante (0 si aún no tiene calificaciones)
 */
class RecomendacionService
{
    public function __construct(private readonly ConfiguracionService $config, private readonly CalificacionService $calificaciones) {}

    /** Cache por petición de los productos cotizados (se usa al puntuar muchos productos). */
    private ?array $cotizados = null;

    public function pesos(): array
    {
        return [
            'categoria' => (int) $this->config->valor('peso_categoria', 40),
            'plan' => (int) $this->config->valor('peso_plan', 30),
            'calificacion' => (int) $this->config->valor('peso_calificacion', 20),
            'reciente' => (int) $this->config->valor('peso_reciente', 10),
        ];
    }

    /** Categorías que el comprador ya cotizó. */
    public function categoriasCotizadas(Comprador $c): array
    {
        return Producto::withTrashed()->whereIn('id', Cotizacion::where('comprador_id', $c->id)->select('producto_id'))
            ->distinct()->pluck('categoria_id')->map(fn ($id) => (int) $id)->all();
    }

    /** Productos que ya recibieron alguna cotización. */
    public function productosCotizados(): array
    {
        return $this->cotizados ??= Cotizacion::distinct()->pluck('producto_id')->map(fn ($id) => (int) $id)->all();
    }

    /** Calificación promedio del fabricante, de 0 a 5 (CalificacionService); sin calificaciones cuenta 0. */
    public function calificacion(int $fabricanteId): float
    {
        return (float) ($this->calificaciones->de($fabricanteId)['promedio'] ?? 0);
    }

    /** @param Collection<int, Producto> $productos  Devuelve [producto_id => puntaje]. */
    public function puntajes(Collection $productos, Comprador $c): array
    {
        $w = $this->pesos();
        $suma = array_sum($w) ?: 1;
        $categorias = $this->categoriasCotizadas($c);
        $cotizados = $this->productosCotizados();

        return $productos->mapWithKeys(function (Producto $p) use ($w, $suma, $categorias, $cotizados) {
            $afinidad = in_array((int) $p->categoria_id, $categorias, true) ? 1 : 0.35;
            $plan = ($p->fabricante->plan->nivel_recomendacion ?? 1) / 3;
            $cal = $this->calificacion($p->fabricante_id) / 5;
            $novedad = in_array((int) $p->id, $cotizados, true) ? 0.4 : 1;

            return [$p->id => (int) round(100 * ($w['categoria'] * $afinidad + $w['plan'] * $plan + $w['calificacion'] * $cal + $w['reciente'] * $novedad) / $suma)];
        })->all();
    }
}
