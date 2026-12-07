<?php

namespace App\Services;

use App\Models\Calificacion;
use App\Models\Orden;

/**
 * Calificación del fabricante (regla 5, una sola consulta):
 *  - Promedio: media de las estrellas que dieron los compradores en órdenes entregadas (1 decimal).
 *  - Opiniones: cantidad de calificaciones.
 *  - Pedidos entregados: órdenes del fabricante en "Entregado al comprador".
 * Sin calificaciones, el promedio es null (se muestra "Sin calificaciones").
 */
class CalificacionService
{
    /** @var array<int, array{promedio: ?float, opiniones: int, entregados: int}> */
    private array $cache = [];

    /** @param int[] $ids  Devuelve [fabricante_id => resumen]. */
    public function resumen(array $ids): array
    {
        $faltan = array_values(array_diff(array_map('intval', $ids), array_keys($this->cache)));
        if ($faltan) {
            $cal = Calificacion::whereIn('fabricante_id', $faltan)->groupBy('fabricante_id')
                ->selectRaw('fabricante_id, AVG(estrellas) as promedio, COUNT(*) as opiniones')->get()->keyBy('fabricante_id');
            $ent = Orden::whereIn('fabricante_id', $faltan)->where('hito_actual', 6)->groupBy('fabricante_id')
                ->selectRaw('fabricante_id, COUNT(*) as total')->pluck('total', 'fabricante_id');
            foreach ($faltan as $id) {
                $c = $cal->get($id);
                $this->cache[$id] = ['promedio' => $c ? round((float) $c->promedio, 1) : null, 'opiniones' => (int) ($c->opiniones ?? 0), 'entregados' => (int) ($ent[$id] ?? 0)];
            }
        }

        return array_intersect_key($this->cache, array_flip(array_map('intval', $ids)));
    }

    public function de(int $fabricanteId): array
    {
        return $this->resumen([$fabricanteId])[$fabricanteId];
    }

    /** Opiniones del perfil público: sin nombre del comprador (P-34), solo ciudad. */
    public function opiniones(int $fabricanteId, int $limite = 10): array
    {
        return Calificacion::where('fabricante_id', $fabricanteId)->with('comprador:id,ciudad')->latest('id')->limit($limite)->get()
            ->map(fn (Calificacion $c) => ['estrellas' => $c->estrellas, 'comentario' => $c->comentario, 'ciudad' => $c->comprador?->ciudad, 'fecha' => $c->created_at->toDateString()])
            ->all();
    }
}
