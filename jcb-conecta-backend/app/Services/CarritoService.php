<?php

namespace App\Services;

use App\Models\CarritoItem;
use App\Models\Comprador;
use App\Models\Cotizacion;
use App\Models\Producto;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * D-35 (V7): carrito del comprador. No es una compra: al enviarlo, cada producto se convierte en una solicitud de cotización
 * para su fabricante, con las mismas reglas que pedirla desde la ficha (plan, pedido mínimo, producto visible, filtro de contacto).
 */
class CarritoService
{
    public const MAXIMO = 50;

    public function __construct(
        private readonly CotizacionService $cotizaciones,
        private readonly CatalogoService $catalogo,
        private readonly BitacoraService $bitacora,
    ) {}

    public function items(Comprador $c): Collection
    {
        return CarritoItem::where('comprador_id', $c->id)->with(['producto.fabricante.plan', 'producto.categoria', 'producto.imagenes', 'producto.variantes'])->orderBy('id')->get();
    }

    public function presentar(Comprador $c): array
    {
        $limite = $c->plan->limite_cotizaciones_mes;
        $usadas = $this->cotizaciones->usadasEnElMes($c);

        return ['items' => $this->items($c)->map(fn (CarritoItem $i) => $this->fila($i))->values(), 'plan' => $c->plan->nombre, 'usadas' => $usadas, 'limite' => $limite,
            'disponibles' => $limite === null ? null : max(0, $limite - $usadas), 'incoterms' => Cotizacion::INCOTERMS];
    }

    private function fila(CarritoItem $i): array
    {
        $p = $i->producto;
        $visible = ! $p->trashed() && $p->esVisible();
        $escala = collect($visible ? $this->catalogo->escalas($p->precioSinImpuesto($this->catalogo->tasa()), $p->pedido_minimo) : [])->last(fn ($e) => $i->cantidad >= $e['desde']);

        return ['id' => $i->id, 'producto_id' => $p->id, 'producto' => $p->nombre, 'categoria' => $p->categoria?->nombre,
            'imagen' => $visible ? $this->catalogo->tarjeta($p)['imagen'] : null,
            'fabricante' => $p->fabricante?->razon_social, 'fabricante_id' => $p->fabricante_id, 'pedido_minimo' => $p->pedido_minimo,
            'cantidad' => $i->cantidad, 'variantes' => $i->variantes ?? [], 'indicaciones' => $i->indicaciones, 'solicita_muestra' => $i->solicita_muestra,
            'precio' => $escala['precio'] ?? null, 'estimado' => $escala ? round($i->cantidad * $escala['precio'], 2) : null,
            // Por qué no se puede enviar (null si está listo): el catálogo pudo cambiar desde que se agregó.
            'motivo' => match (true) {
                ! $visible => 'El producto ya no está disponible.',
                $i->cantidad < $p->pedido_minimo => "El pedido mínimo ahora es de {$p->pedido_minimo} unidades.",
                default => null,
            }];
    }

    /** Agrega el producto; si ya estaba, reemplaza su cantidad e indicaciones. */
    public function agregar(Comprador $c, Producto $p, array $d, User $user): CarritoItem
    {
        [$cantidad, $variantes] = $this->cotizaciones->revisar($c, $p, $d);

        return DB::transaction(function () use ($c, $p, $d, $user, $cantidad, $variantes) {
            Comprador::whereKey($c->id)->lockForUpdate()->first();
            $otros = CarritoItem::where('comprador_id', $c->id)->where('producto_id', '!=', $p->id)->count();
            if ($otros >= self::MAXIMO) {
                throw ValidationException::withMessages(['producto_id' => 'El carrito admite hasta '.self::MAXIMO.' productos. Envía o quita alguno.']);
            }

            return CarritoItem::updateOrCreate(['comprador_id' => $c->id, 'producto_id' => $p->id], ['cantidad' => $cantidad, 'variantes' => $variantes ?: null,
                'indicaciones' => $d['indicaciones'] ?? null, 'solicita_muestra' => (bool) ($d['solicita_muestra'] ?? false), 'agregado_por' => $user->id]);
        });
    }

    /**
     * Envía los productos elegidos (o todos): o salen todas las cotizaciones o ninguna. Los avisos van al final, ya guardadas.
     *
     * @param  int[]|null  $ids
     * @return Collection<int, Cotizacion>
     */
    public function enviar(Comprador $c, ?array $ids, array $comun, User $user): Collection
    {
        $creadas = DB::transaction(function () use ($c, $ids, $comun, $user) {
            // Un segundo clic espera aquí y encuentra el carrito ya vacío.
            Comprador::whereKey($c->id)->lockForUpdate()->first();
            $items = $this->items($c)->when($ids !== null, fn ($l) => $l->whereIn('id', $ids));
            if ($items->isEmpty()) {
                throw ValidationException::withMessages(['items' => 'Tu carrito no tiene productos por enviar.']);
            }
            $limite = $c->plan->limite_cotizaciones_mes;
            $quedan = $limite === null ? null : max(0, $limite - $this->cotizaciones->usadasEnElMes($c));
            if ($quedan !== null && $items->count() > $quedan) {
                throw ValidationException::withMessages(['items' => "Tu plan {$c->plan->nombre} permite {$quedan} cotizaciones más este mes y elegiste {$items->count()}. Elige menos productos o mejora tu membresía."]);
            }
            $creadas = collect();
            $errores = [];
            foreach ($items as $i) {
                try {
                    $creadas->push($this->cotizaciones->crear($c, $i->producto, $comun + ['cantidad' => $i->cantidad, 'variantes' => $i->variantes ?? [],
                        'indicaciones' => $i->indicaciones, 'solicita_muestra' => $i->solicita_muestra], $user));
                } catch (ValidationException $e) {
                    $errores["items.{$i->id}"] = "{$i->producto->nombre}: ".collect($e->errors())->flatten()->first();
                }
            }
            if ($errores) {
                throw ValidationException::withMessages($errores);
            }
            CarritoItem::whereIn('id', $items->pluck('id'))->delete();
            $this->bitacora->registrar("Envió su carrito: {$creadas->count()} cotizaciones ({$creadas->pluck('codigo')->join(', ')})", 'Cotizaciones', $c);

            return $creadas;
        });
        $creadas->each(fn (Cotizacion $q) => $this->cotizaciones->avisarSolicitud($q));

        return $creadas;
    }
}
