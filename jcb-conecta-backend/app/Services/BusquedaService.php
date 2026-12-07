<?php

namespace App\Services;

use App\Models\Comprador;
use App\Models\Fabricante;
use App\Models\Producto;
use App\Models\User;

/** Búsqueda global (Ctrl+K): cada sección según lo que el usuario puede ver. */
class BusquedaService
{
    public const LIMITE = 5;

    public function __construct(private readonly OrdenService $ordenes, private readonly CotizacionService $cotizaciones) {}

    public function buscar(User $user, string $q): array
    {
        $empresa = $user->empresa();
        $res = [];

        $productos = match (true) {
            $user->esInterno() && $user->puedeUsarModulo('catalogo_moderacion') => Producto::query(),
            $empresa instanceof Fabricante => Producto::where('fabricante_id', $empresa->id),
            $empresa instanceof Comprador && $user->puedeUsarModulo('catalogo') => Producto::visibles(),
            default => null,
        };
        if ($productos) {
            $res['productos'] = $productos->with('fabricante:id,razon_social')->where('productos.nombre', 'like', "%{$q}%")
                ->limit(self::LIMITE)->get()
                ->map(fn ($p) => ['id' => $p->id, 'titulo' => $p->nombre, 'detalle' => $p->fabricante->razon_social.' · '.$p->estado]);
        }

        $fabricantes = match (true) {
            $user->esInterno() && $user->puedeUsarModulo('fabricantes') => Fabricante::query(),
            $empresa instanceof Comprador && $user->puedeUsarModulo('fabricantes_verificados') => Fabricante::where('estado', Fabricante::APROBADO),
            default => null,
        };
        if ($fabricantes) {
            $res['fabricantes'] = $fabricantes->where('razon_social', 'like', "%{$q}%")->limit(self::LIMITE)->get()
                ->map(fn ($f) => ['id' => $f->id, 'titulo' => $f->razon_social, 'detalle' => $f->rubro.' · '.$f->estado]);
        }

        if ($user->esInterno() && $user->puedeUsarModulo('compradores')) {
            $res['compradores'] = Comprador::where('razon_social', 'like', "%{$q}%")->limit(self::LIMITE)->get()
                ->map(fn ($c) => ['id' => $c->id, 'titulo' => $c->razon_social, 'detalle' => $c->ciudad.' · '.$c->estado]);
        }

        // E17: órdenes y cotizaciones (1.7), con la misma visibilidad que sus pantallas y enlace directo.
        $rutaOrdenes = $user->puedeUsarModulo('ordenes') ? '/ordenes' : ($user->puedeUsarModulo('mis_ordenes') ? '/mis-ordenes' : null);
        if ($rutaOrdenes) {
            // Solo se necesita el nombre del producto: se quitan las relaciones que carga la pantalla de órdenes.
            $res['ordenes'] = $this->ordenes->visiblesPara($user)->setEagerLoads([])->with('producto:id,nombre')
                ->where(fn ($w) => $w->where('ordenes.codigo', 'like', "%{$q}%")->orWhereHas('producto', fn ($p) => $p->withTrashed()->where('nombre', 'like', "%{$q}%")))
                ->latest('id')->limit(self::LIMITE)->get()
                ->map(fn ($o) => ['id' => $o->id, 'titulo' => $o->codigo.' · '.$o->producto->nombre, 'detalle' => $o->etapa(), 'ruta' => "{$rutaOrdenes}/{$o->id}"]);
        }
        $rutaCotizaciones = collect(['cotizaciones' => '/cotizaciones', 'mis_cotizaciones' => '/mis-cotizaciones', 'solicitudes' => '/solicitudes'])
            ->first(fn ($ruta, $modulo) => $user->puedeUsarModulo($modulo));
        if ($rutaCotizaciones) {
            $res['cotizaciones'] = $this->cotizaciones->visiblesPara($user)->setEagerLoads([])->with('producto:id,nombre')
                ->where(fn ($w) => $w->where('cotizaciones.codigo', 'like', "%{$q}%")->orWhereHas('producto', fn ($p) => $p->withTrashed()->where('nombre', 'like', "%{$q}%")))
                ->latest('id')->limit(self::LIMITE)->get()
                ->map(fn ($c) => ['id' => $c->id, 'titulo' => $c->codigo.' · '.$c->producto->nombre, 'detalle' => $c->estado, 'ruta' => "{$rutaCotizaciones}?abrir={$c->id}"]);
        }

        return $res;
    }
}
