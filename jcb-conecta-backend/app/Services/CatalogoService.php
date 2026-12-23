<?php

namespace App\Services;

use App\Models\Comprador;
use App\Models\Fabricante;
use App\Models\Producto;
use App\Models\ProductoVista;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/** Consultas y presentación del catálogo (tarjetas, ficha, escalas y variantes). */
class CatalogoService
{
    public function __construct(
        private readonly MediaService $media,
        private readonly ConfiguracionService $config,
        private readonly RecomendacionService $recomendaciones,
        private readonly CalificacionService $calificaciones,
        private readonly PublicidadService $publicidad,
    ) {}

    public function tasa(): float
    {
        return \App\Support\Impuesto::tasa();
    }

    public function visibles(): Builder
    {
        return Producto::visibles()->with(['fabricante.plan', 'categoria', 'imagenes']);
    }

    /**
     * Catálogo del comprador con filtros del prototipo: texto (producto o fabricante), categoría,
     * precio máximo, fabricante, solo favoritos y orden (recomendados, menor o mayor precio).
     */
    public function buscar(Comprador $c, array $f): Collection
    {
        $favoritos = $c->favoritos()->pluck('productos.id')->all();
        $productos = $this->visibles()
            ->when($f['q'] ?? null, fn ($q, $t) => $q->where(fn ($w) => $w->where('productos.nombre', 'like', "%{$t}%")
                ->orWhereHas('fabricante', fn ($x) => $x->where('razon_social', 'like', "%{$t}%"))))
            ->when($f['categoria_id'] ?? null, fn ($q, $id) => $q->where('categoria_id', $id))
            ->when($f['fabricante_id'] ?? null, fn ($q, $id) => $q->where('fabricante_id', $id))
            ->when(! empty($f['solo_favoritos']), fn ($q) => $q->whereIn('productos.id', $favoritos))
            ->get();

        $tasa = $this->tasa();
        if (! empty($f['precio_max'])) {
            $productos = $productos->filter(fn (Producto $p) => $p->precioSinImpuesto($tasa) <= (float) $f['precio_max']);
        }
        $puntajes = $this->recomendaciones->puntajes($productos, $c);
        $productos = match ($f['orden'] ?? 'recomendados') {
            'precio_asc' => $productos->sortBy(fn ($p) => $p->precioSinImpuesto($tasa)),
            'precio_desc' => $productos->sortByDesc(fn ($p) => $p->precioSinImpuesto($tasa)),
            default => $productos->sortByDesc(fn ($p) => $puntajes[$p->id]),
        };

        // D-13: al buscar un texto con el orden «Recomendados», los productos de las marcas con
        // «Primeros resultados de búsqueda» van primero, en el orden de exposición, rotulados «Publicidad».
        $patrocinados = [];
        if (! empty($f['q']) && ($f['orden'] ?? 'recomendados') === 'recomendados') {
            $patrocinados = array_flip($this->publicidad->fabricantesBusqueda());
            if ($patrocinados) {
                [$primeros, $resto] = $productos->partition(fn ($p) => isset($patrocinados[$p->fabricante_id]));
                $productos = $primeros->sortBy(fn ($p) => $patrocinados[$p->fabricante_id])->concat($resto);
            }
        }

        return $productos->values()->map(fn ($p) => $this->tarjeta($p, $favoritos, $puntajes[$p->id] ?? null)
            + ['publicidad' => isset($patrocinados[$p->fabricante_id])]);
    }

    /** Opciones de filtro: categorías y fabricantes que tienen productos visibles. */
    public function opcionesFiltro(): array
    {
        $visibles = Producto::visibles();

        return [
            'categorias' => \App\Models\Categoria::whereIn('id', (clone $visibles)->select('categoria_id'))->orderBy('orden')->get(['id', 'nombre']),
            'fabricantes' => Fabricante::whereIn('id', (clone $visibles)->select('fabricante_id'))->orderBy('razon_social')->get(['id', 'razon_social']),
        ];
    }

    public function recomendados(Comprador $c, ?int $limite = null): Collection
    {
        $productos = $this->visibles()->get();
        $puntajes = $this->recomendaciones->puntajes($productos, $c);
        $favoritos = $c->favoritos()->pluck('productos.id')->all();

        return $productos->sortByDesc(fn ($p) => $puntajes[$p->id])->values()
            ->when($limite, fn ($x) => $x->take($limite))
            ->map(fn ($p) => $this->tarjeta($p, $favoritos, $puntajes[$p->id]));
    }

    public function tarjeta(Producto $p, array $favoritos = [], ?int $puntaje = null): array
    {
        $img = $p->imagenes->first();

        return [
            'id' => $p->id,
            'nombre' => $p->nombre,
            'categoria' => $p->categoria->nombre,
            'fabricante' => ['id' => $p->fabricante->id, 'razon_social' => $p->fabricante->razon_social, 'plan' => $p->fabricante->plan->nombre],
            'precio' => $p->precioSinImpuesto($this->tasa()),
            'pedido_minimo' => $p->pedido_minimo,
            'imagen' => $img ? $this->media->urlImagen($img) : null,
            'video_segundos' => $p->video_duracion_segundos,
            'favorito' => in_array($p->id, $favoritos, true),
            'puntaje' => $puntaje,
            'estado' => $p->estado,
        ];
    }

    /** Ficha completa del producto. $comprador presente = vista del comprador (favorito, similares, vista registrada). */
    public function ficha(Producto $p, ?Comprador $comprador): array
    {
        $p->loadMissing(['fabricante.plan', 'categoria', 'imagenes', 'variantes']);
        $tasa = $this->tasa();
        $precio = $p->precioSinImpuesto($tasa);
        $f = $p->fabricante;
        $favoritos = $comprador ? $comprador->favoritos()->pluck('productos.id')->all() : [];

        $similares = $this->visibles()->where('categoria_id', $p->categoria_id)->whereKeyNot($p->id)->limit(3)->get()
            ->map(fn ($x) => $this->tarjeta($x, $favoritos));

        return [
            'id' => $p->id,
            'nombre' => $p->nombre,
            'categoria' => $p->categoria->nombre,
            'categoria_id' => $p->categoria_id,
            'estado' => $p->estado,
            'motivo_rechazo' => $p->motivo_rechazo,
            'precio' => $precio,
            'pedido_minimo' => $p->pedido_minimo,
            'tallas' => $p->tallas,
            'imagenes' => $p->imagenes->map(fn ($i) => ['id' => $i->id, 'url' => $this->media->urlImagen($i)])->values(),
            'video' => $p->video_ruta ? ['url' => $this->media->urlVideo($p), 'segundos' => $p->video_duracion_segundos] : null,
            'video_max_plan' => $f->plan->video_max_segundos,
            'plan_fabricante' => $f->plan->nombre,
            'favorito' => in_array($p->id, $favoritos, true),
            'fabricante' => [
                'id' => $f->id, 'razon_social' => $f->razon_social, 'rubro' => $f->rubro, 'plan' => $f->plan->nombre,
                'calificacion' => $this->calificaciones->de($f->id),
            ],
            'variantes' => $this->matrizVariantes($p),
            'escalas' => $this->escalas($precio, $p->pedido_minimo),
            'especificaciones' => array_filter([
                'Composición' => $p->composicion, 'Gramaje' => $p->gramaje, 'Tejido' => $p->tejido, 'Cuidado' => $p->cuidado,
                'Capacidad mensual' => $p->capacidad_mensual ? 'hasta '.\App\Support\Formato::numero($p->capacidad_mensual).' u.' : null,
                'Tiempo de producción' => $p->dias_produccion ? $p->dias_produccion.' días' : null,
            ]),
            'similares' => $similares,
        ];
    }

    /** Colores, tallas y stock declarado (matriz color x talla). */
    public function matrizVariantes(Producto $p): ?array
    {
        $v = $p->variantes;
        if ($v->isEmpty()) {
            return null;
        }

        return [
            'colores' => $v->pluck('color')->unique()->values(),
            'tallas' => $v->pluck('talla')->unique()->values(),
            'stock' => $v->mapWithKeys(fn ($x) => ["{$x->color}|{$x->talla}" => $x->stock]),
        ];
    }

    /** Escalas referenciales de precio por volumen (parámetros en Configuración). */
    public function escalas(float $precio, int $moq): array
    {
        $d2 = (int) $this->config->valor('escala2_desde', 3) * $moq;
        $d3 = (int) $this->config->valor('escala3_desde', 8) * $moq;

        return [
            ['desde' => $moq, 'hasta' => $d2 - 1, 'precio' => round($precio, 2)],
            ['desde' => $d2, 'hasta' => $d3 - 1, 'precio' => round($precio * (1 - $this->config->valor('escala2_descuento', 4) / 100), 2)],
            ['desde' => $d3, 'hasta' => null, 'precio' => round($precio * (1 - $this->config->valor('escala3_descuento', 8) / 100), 2)],
        ];
    }

    public function registrarVista(Producto $p, Comprador $c): void
    {
        // V5: el administrador que mira como un comprador no suma visitas.
        if (VerComoService::activo(\Illuminate\Support\Facades\Auth::user())) {
            return;
        }
        ProductoVista::create(['producto_id' => $p->id, 'comprador_id' => $c->id, 'fecha' => now()]);
    }

    /** ¿Puede este usuario ver este producto? */
    public function puedeVer(User $user, Producto $p): bool
    {
        if ($user->esInterno()) {
            return $user->puedeUsarModulo('catalogo_moderacion') || $user->puedeUsarModulo('fabricantes');
        }
        $empresa = $user->empresa();
        if ($empresa instanceof Fabricante) {
            return $p->fabricante_id === $empresa->id || $p->esVisible();
        }

        return $p->esVisible();
    }
}
