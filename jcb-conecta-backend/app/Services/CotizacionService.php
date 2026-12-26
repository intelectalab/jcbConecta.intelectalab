<?php

namespace App\Services;

use App\Models\Comprador;
use App\Models\Contraoferta;
use App\Models\Cotizacion;
use App\Models\Fabricante;
use App\Models\Muestra;
use App\Models\Orden;
use App\Models\Producto;
use App\Models\User;
use App\Support\Formato;
use App\Support\Impuesto;
use App\Support\Reglas;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Reglas del motor comercial: solicitud, respuesta con escalas, contraoferta, rechazo, aceptación y vencimiento. */
class CotizacionService
{
    /** E27: límites para que cantidades y montos quepan en sus columnas. */
    public const CANTIDAD_MAXIMA = 10000000;

    public const TOTAL_MAXIMO = 9999999999.99;

    public function __construct(
        private readonly SecuenciaService $secuencias,
        private readonly FiltroContactoService $filtro,
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
        private readonly ConfiguracionService $config,
        private readonly CatalogoService $catalogo,
        private readonly TributoService $tributos,
    ) {}

    /** Cotizaciones que el usuario puede ver: las de su empresa o todas si es JCB con el módulo. */
    public function visiblesPara(User $user): Builder
    {
        $q = Cotizacion::query()->with(['comprador:id,razon_social,ciudad', 'fabricante:id,razon_social', 'producto.imagenes', 'muestra', 'orden:id,cotizacion_id,codigo,modalidad,total_comprador', 'contraoferta']);
        $e = $user->empresa();

        return match (true) {
            $e instanceof Comprador => $q->where('comprador_id', $e->id),
            $e instanceof Fabricante => $q->where('fabricante_id', $e->id),
            $user->puedeUsarModulo('cotizaciones') => $q,
            default => $q->whereRaw('1 = 0'),
        };
    }

    /** Cotizaciones del comprador en el mes calendario actual (todas, incluidas rechazadas: P-24; no las que anuló JCB: D-25). */
    public function usadasEnElMes(Comprador $c): int
    {
        return $c->hasMany(Cotizacion::class)->whereBetween('created_at', [now()->startOfMonth(), now()->endOfMonth()])
            ->where('estado', '!=', Cotizacion::ANULADA)->count();
    }

    /**
     * E44 (D-25): JCB anula una cotización que aún no es orden. No se borra ni se edita: queda en el historial con el
     * motivo, y se avisa al comprador y al fabricante.
     */
    public function anular(Cotizacion $q, string $motivo, User $actor): void
    {
        if (! in_array($q->estado, [Cotizacion::SOLICITADA, Cotizacion::RESPONDIDA], true) || $q->orden) {
            throw ValidationException::withMessages(['estado' => 'Solo se anulan cotizaciones solicitadas o respondidas, sin orden.']);
        }
        $q->update(['estado' => Cotizacion::ANULADA, 'resuelta_at' => now(), 'motivo_anulacion' => $motivo, 'anulada_por' => $actor->id]);
        $q->contraoferta?->estado === Contraoferta::PENDIENTE && $q->contraoferta->update(['estado' => Contraoferta::RECHAZADA, 'resuelta_at' => now()]);
        $this->bitacora->registrar("Anuló la cotización {$q->codigo}: {$motivo}", 'Cotizaciones', $q);
        $texto = "JCB anuló la cotización {$q->codigo}. Motivo: {$motivo}";
        $this->notificaciones->enviar($q->comprador->usuarios()->get(), 'cotizacion_respondida', $texto, "/mis-cotizaciones?abrir={$q->id}");
        $this->notificaciones->enviar($q->fabricante->usuarios()->get(), 'solicitud_cotizacion', $texto, "/solicitudes?abrir={$q->id}");
    }

    /**
     * Recompra (Mis proveedores): nueva cotización del mismo producto con la misma cantidad, tallas e Incoterm
     * de la orden original. Aplica las mismas reglas que una solicitud (plan, pedido mínimo, producto visible).
     */
    public function recomprar(Comprador $c, Orden $o, User $user): Cotizacion
    {
        if ($o->comprador_id !== $c->id) {
            throw new NotFoundHttpException('La orden no existe.');
        }
        $original = $o->cotizacion()->with('variantes')->first();

        return $this->solicitar($c, $o->producto, [
            'cantidad' => $o->cantidad, 'indicaciones' => "Recompra de {$o->codigo}", 'incoterm' => $original?->incoterm,
            'variantes' => $original ? $original->variantes->map->only('color', 'talla', 'cantidad')->all() : [],
            'orden_origen_id' => $o->id,
        ], $user);
    }

    public function solicitar(Comprador $c, Producto $p, array $d, User $user): Cotizacion
    {
        $q = $this->crear($c, $p, $d, $user);
        $this->avisarSolicitud($q);

        return $q;
    }

    /**
     * Reglas de una solicitud: cuenta activa, producto visible, pedido mínimo y sin datos de contacto. También las usa el carrito.
     *
     * @return array{0: int, 1: array} cantidad total y cantidades por color y talla
     */
    public function revisar(Comprador $c, Producto $p, array $d): array
    {
        if (! $c->estaHabilitada()) {
            throw ValidationException::withMessages(['producto_id' => 'Tu cuenta no está activa.']);
        }
        if (! $p->esVisible()) {
            throw ValidationException::withMessages(['producto_id' => 'El producto no está disponible.']);
        }
        $variantes = array_values(array_filter($d['variantes'] ?? [], fn ($v) => (int) $v['cantidad'] > 0));
        $cantidad = $variantes ? array_sum(array_column($variantes, 'cantidad')) : (int) ($d['cantidad'] ?? 0);
        if ($cantidad > self::CANTIDAD_MAXIMA) {
            throw ValidationException::withMessages(['cantidad' => 'La cantidad no puede superar '.Formato::numero(self::CANTIDAD_MAXIMA).' unidades.']);
        }
        if ($cantidad < $p->pedido_minimo) {
            throw ValidationException::withMessages(['cantidad' => "El pedido mínimo es {$p->pedido_minimo} unidades (tienes {$cantidad})."]);
        }
        $this->filtro->exigirSinContacto(['indicaciones' => $d['indicaciones'] ?? null, 'especificaciones' => $d['especificaciones'] ?? null]);

        return [$cantidad, $variantes];
    }

    /** Guarda la solicitud sin avisar: quien la llama avisa al fabricante cuando todo quedó guardado. */
    public function crear(Comprador $c, Producto $p, array $d, User $user): Cotizacion
    {
        [$cantidad, $variantes] = $this->revisar($c, $p, $d);

        return DB::transaction(function () use ($c, $p, $d, $user, $variantes, $cantidad) {
            // E26: se bloquea la fila del comprador para que dos solicitudes en paralelo no superen el límite mensual.
            Comprador::whereKey($c->id)->lockForUpdate()->first();
            $limite = $c->plan->limite_cotizaciones_mes;
            if ($limite !== null && $this->usadasEnElMes($c) >= $limite) {
                throw ValidationException::withMessages(['cantidad' => "Alcanzaste el límite de cotizaciones de tu plan {$c->plan->nombre}. Mejora tu membresía."]);
            }
            $q = Cotizacion::create([
                'codigo' => $this->secuencias->cotizacion(), 'comprador_id' => $c->id, 'fabricante_id' => $p->fabricante_id,
                'producto_id' => $p->id, 'cantidad' => $cantidad, 'indicaciones' => $d['indicaciones'] ?? null,
                'solicita_muestra' => (bool) ($d['solicita_muestra'] ?? false), 'incoterm' => $d['incoterm'] ?? null,
                'fecha_requerida' => $d['fecha_requerida'] ?? null, 'especificaciones' => $d['especificaciones'] ?? null,
                'estado' => Cotizacion::SOLICITADA, 'solicitada_por' => $user->id, 'orden_origen_id' => $d['orden_origen_id'] ?? null,
            ]);
            foreach ($variantes as $v) {
                $q->variantes()->create(['color' => $v['color'], 'talla' => $v['talla'], 'cantidad' => (int) $v['cantidad']]);
            }
            if ($q->solicita_muestra) {
                $q->muestra()->create(['codigo' => $this->secuencias->muestra(), 'estado' => Muestra::SOLICITADA]);
            }
            $this->bitacora->registrar("Solicitó la cotización {$q->codigo} ({$p->nombre}, {$cantidad} u.)", 'Cotizaciones', $q);

            return $q;
        });
    }

    public function avisarSolicitud(Cotizacion $q): void
    {
        $this->notificaciones->enviar($q->fabricante->usuarios()->get(), 'solicitud_cotizacion', "Nueva solicitud de cotización {$q->codigo} de {$q->comprador->razon_social}", "/solicitudes?abrir={$q->id}");
    }

    /** Respuesta del fabricante: escalas de precio, plazo, validez y condición de pago. */
    public function responder(Cotizacion $q, array $d): Cotizacion
    {
        if ($q->estado !== Cotizacion::SOLICITADA) {
            throw ValidationException::withMessages(['escalas' => 'Esta cotización ya fue respondida.']);
        }
        $escalas = collect($d['escalas'])->map(fn ($e) => ['desde' => (int) $e['desde'], 'precio' => round((float) $e['precio'], 2)])->sortBy('desde')->values()->all();
        foreach ($escalas as $i => $e) {
            if ($i > 0 && $e['desde'] <= $escalas[$i - 1]['desde']) {
                throw ValidationException::withMessages(['escalas' => 'Cada escala debe empezar en una cantidad mayor que la anterior.']);
            }
        }
        if ($escalas[0]['desde'] > $q->cantidad) {
            throw ValidationException::withMessages(['escalas' => "La primera escala debe cubrir la cantidad solicitada ({$q->cantidad} u.)."]);
        }

        $this->exigirTotalDentroDelMaximo($q->cantidad, Impuesto::sinImpuesto(Cotizacion::precioDeEscala($escalas, $q->cantidad), (bool) $d['precio_incluye_impuesto']), 'escalas');

        DB::transaction(function () use ($q, $d, $escalas) {
            $q->escalas()->get()->each->delete();
            foreach ($escalas as $e) {
                $q->escalas()->create(['desde_cantidad' => $e['desde'], 'precio' => $e['precio'], 'precio_incluye_impuesto' => (bool) $d['precio_incluye_impuesto']]);
            }
            $q->update([
                'precio_unitario' => Cotizacion::precioDeEscala($escalas, $q->cantidad), 'precio_incluye_impuesto' => (bool) $d['precio_incluye_impuesto'],
                'plazo_dias' => $d['plazo_dias'], 'validez_dias' => $d['validez_dias'], 'vence_el' => today()->addDays((int) $d['validez_dias']),
                'condicion_pago' => $d['condicion_pago'], 'estado' => Cotizacion::RESPONDIDA, 'respondida_at' => now(),
            ]);
            $this->bitacora->registrar("Respondió la cotización {$q->codigo}: ".Formato::monto($q->precioSinImpuesto())." por unidad, {$q->plazo_dias} días", 'Cotizaciones', $q);
        });
        $this->notificaciones->enviar($q->comprador->usuarios()->get(), 'cotizacion_respondida',
            "Cotización {$q->codigo} respondida por {$q->fabricante->razon_social}", "/mis-cotizaciones?abrir={$q->id}");

        return $q;
    }

    public function rechazar(Cotizacion $q): void
    {
        if ($q->estado !== Cotizacion::RESPONDIDA) {
            throw ValidationException::withMessages(['estado' => 'Solo se rechazan cotizaciones respondidas.']);
        }
        $q->update(['estado' => Cotizacion::RECHAZADA, 'resuelta_at' => now()]);
        $this->bitacora->registrar("Rechazó la cotización {$q->codigo}", 'Cotizaciones', $q);
        $this->notificaciones->enviar($q->fabricante->usuarios()->get(), 'solicitud_cotizacion', "El comprador rechazó la cotización {$q->codigo}", "/solicitudes?abrir={$q->id}");
    }

    /** Una contraoferta por cotización (P-26). */
    public function contraofertar(Cotizacion $q, float $precio, ?string $comentario): Contraoferta
    {
        if ($q->estado !== Cotizacion::RESPONDIDA || $q->estaVencida()) {
            throw ValidationException::withMessages(['precio' => 'Solo se puede negociar una cotización respondida y vigente.']);
        }
        if ($q->contraoferta) {
            throw ValidationException::withMessages(['precio' => 'Ya enviaste una contraoferta para esta cotización.']);
        }
        $this->filtro->exigirSinContacto(['comentario' => $comentario]);
        $this->exigirTotalDentroDelMaximo($q->cantidad, $precio, 'precio');
        $c = $q->contraoferta()->create(['precio' => round($precio, 2), 'precio_incluye_impuesto' => false, 'comentario' => $comentario, 'estado' => Contraoferta::PENDIENTE]);
        $this->bitacora->registrar('Contraoferta de '.Formato::monto($c->precio)." por unidad en {$q->codigo}", 'Cotizaciones', $q);
        $this->notificaciones->enviar($q->fabricante->usuarios()->get(), 'solicitud_cotizacion', 'Contraoferta de '.Formato::monto($c->precio)." por unidad en la cotización {$q->codigo}", "/solicitudes?abrir={$q->id}");

        return $c;
    }

    /** El fabricante acepta (el precio pasa a ser el propuesto) o mantiene su precio. */
    public function resolverContraoferta(Cotizacion $q, bool $aceptar): void
    {
        $c = $q->contraoferta;
        if (! $c || $c->estado !== Contraoferta::PENDIENTE) {
            throw ValidationException::withMessages(['contraoferta' => 'No hay una contraoferta pendiente.']);
        }
        DB::transaction(function () use ($q, $c, $aceptar) {
            $c->update(['estado' => $aceptar ? Contraoferta::ACEPTADA : Contraoferta::RECHAZADA, 'resuelta_at' => now()]);
            if ($aceptar) {
                // La contraoferta se propone sin impuesto (como se muestra al comprador).
                $q->update(['precio_unitario' => $c->precio, 'precio_incluye_impuesto' => false]);
                // La escala que corresponde a la cantidad solicitada toma el precio acordado (P-26).
                $vigente = $q->escalas()->reorder()->where('desde_cantidad', '<=', $q->cantidad)->orderByDesc('desde_cantidad')->first();
                $vigente?->update(['precio' => $c->precio, 'precio_incluye_impuesto' => false]);
            }
            $this->bitacora->registrar(($aceptar ? 'Aceptó' : 'Rechazó')." la contraoferta de {$q->codigo}", 'Cotizaciones', $q);
        });
        $this->notificaciones->enviar($q->comprador->usuarios()->get(), 'cotizacion_respondida',
            "Tu contraoferta en {$q->codigo} fue ".($aceptar ? 'aceptada' : 'rechazada'), "/mis-cotizaciones?abrir={$q->id}");
    }

    /** Aceptar con modalidad A o B: la modalidad queda bloqueada y se crea la orden con el % congelado (P-03). */
    public function aceptar(Cotizacion $q, string $modalidad): Orden
    {
        $porcentaje = $this->porcentaje($modalidad);

        $orden = DB::transaction(function () use ($q, $modalidad, $porcentaje) {
            // E26: con la cotización bloqueada, un segundo clic ve que ya fue aceptada.
            $q = Cotizacion::whereKey($q->id)->lockForUpdate()->firstOrFail();
            if ($motivo = $q->motivoNoAceptable()) {
                throw ValidationException::withMessages(['modalidad' => $motivo]);
            }
            $orden = Orden::create([
                'codigo' => $this->secuencias->orden(), 'cotizacion_id' => $q->id, 'comprador_id' => $q->comprador_id,
                'fabricante_id' => $q->fabricante_id, 'producto_id' => $q->producto_id, 'cantidad' => $q->cantidad,
                'precio_unitario' => $q->precio_unitario, 'precio_incluye_impuesto' => $q->precio_incluye_impuesto,
                'modalidad' => $modalidad, 'porcentaje_jcb' => $porcentaje, 'condicion_pago' => $q->condicion_pago,
                'incoterm' => $q->incoterm, 'plazo_dias' => $q->plazo_dias, 'hito_actual' => 0,
                'horas_incidencia' => (int) Reglas::valor('incidencia_horas'),
            ] + Orden::calcularMontos($q->cantidad, $q->precioSinImpuesto(), $porcentaje));
            $orden->crearPlanHitos();
            $q->update(['estado' => Cotizacion::ACEPTADA, 'resuelta_at' => now()]);
            $this->bitacora->registrar("Aceptó la cotización {$q->codigo} con modalidad {$modalidad} (bloqueada) → {$orden->codigo}", 'Órdenes', $orden);

            return $orden;
        });
        $this->notificaciones->enviar($q->fabricante->usuarios()->get(), 'avance_orden', "Cotización aceptada: nueva orden {$orden->codigo}", "/mis-ordenes/{$orden->id}");
        $this->notificaciones->aModulo('ordenes', "Nueva orden {$orden->codigo} · modalidad {$modalidad}", "/ordenes/{$orden->id}");

        return $orden;
    }

    /**
     * E27: el total de la orden (con el mayor % de JCB) debe caber en las columnas de montos (decimal 12,2).
     * Se revisa al cotizar y al contraofertar para no fallar recién al aceptar.
     */
    private function exigirTotalDentroDelMaximo(int $cantidad, float $precio, string $campo): void
    {
        $total = $cantidad * $precio * (1 + max($this->porcentaje('A'), $this->porcentaje('B')) / 100);
        if ($total > self::TOTAL_MAXIMO) {
            throw ValidationException::withMessages([$campo => 'El total supera el máximo que admite la plataforma ('.Formato::monto(self::TOTAL_MAXIMO).'). Divide el pedido en varias cotizaciones.']);
        }
    }

    public function porcentaje(string $modalidad): float
    {
        return (float) $this->config->valor($modalidad === 'A' ? 'comision_a' : 'margen_b', 0);
    }

    /**
     * Vista previa de montos para el modal de aceptación (misma regla que la orden).
     * P-34 (E8): en B el margen de reventa es interno: el comprador solo ve su total.
     */
    public function previaModalidades(Cotizacion $q): array
    {
        $a = Orden::calcularMontos($q->cantidad, $q->precioSinImpuesto(), $this->porcentaje('A'));
        $b = Orden::calcularMontos($q->cantidad, $q->precioSinImpuesto(), $this->porcentaje('B'));

        return [
            // D-36: estimado de impuestos con las tasas de JCB (null mientras no las defina).
            'A' => ['porcentaje' => $this->porcentaje('A'), 'impuestos' => $this->tributos->estimar($a['valor_mercaderia'], $q->cantidad)] + $a,
            'B' => ['total_comprador' => $b['total_comprador'], 'impuestos' => $this->tributos->estimar($b['total_comprador'], $q->cantidad)],
        ];
    }

    /** Marca como vencidas las respondidas cuya validez ya pasó. Devuelve cuántas cambió. */
    public function vencer(): int
    {
        $n = 0;
        Cotizacion::where('estado', Cotizacion::RESPONDIDA)->whereDate('vence_el', '<', today())->get()->each(function (Cotizacion $q) use (&$n) {
            $q->update(['estado' => Cotizacion::VENCIDA, 'resuelta_at' => now()]);
            $this->bitacora->registrar("La cotización {$q->codigo} venció sin aceptarse", 'Cotizaciones', $q, null);
            $n++;
        });

        return $n;
    }

    /** Escalas sugeridas para el formulario de respuesta (mismos parámetros que la ficha del producto). */
    public function escalasSugeridas(Cotizacion $q): array
    {
        return $this->catalogo->escalas($q->producto->precioSinImpuesto($this->catalogo->tasa()), $q->producto->pedido_minimo);
    }
}
