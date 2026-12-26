<?php

namespace App\Services;

use App\Models\Anticipo;
use App\Models\Bitacora;
use App\Models\ChatMensaje;
use App\Models\Comprador;
use App\Models\Cotizacion;
use App\Models\Fabricante;
use App\Models\Caso;
use App\Models\Orden;
use App\Models\OrdenHito;
use App\Models\Producto;
use App\Models\ProductoVista;
use Illuminate\Support\Collection;

/**
 * Paneles (regla 5): Centro de control, Reportes e Inicio de comprador y fabricante.
 * Cada indicador tiene su regla aquí (secciones 4.1, 4.5 y 4.6 del análisis) y reutiliza
 * RiesgoService, CalificacionService, IndicadoresService y ReferidoService para que coincida con su módulo.
 */
class PanelService
{
    public function __construct(
        private readonly RiesgoService $riesgo,
        private readonly CalificacionService $calificaciones,
        private readonly CotizacionService $cotizaciones,
        private readonly CatalogoService $catalogo,
        private readonly ReferidoService $referidos,
        private readonly MediaService $media,
        private readonly IndicadoresService $indicadores,
    ) {}

    /** Últimos N meses (incluido el actual) como 'AAAA-MM'. */
    private function meses(int $n = 6): array
    {
        return collect(range($n - 1, 0))->map(fn ($i) => now()->startOfMonth()->subMonths($i)->format('Y-m'))->all();
    }

    /** Serie mensual: suma (o conteo) por mes de creación de las órdenes. */
    private function serie(Collection $ordenes, ?string $campo): array
    {
        return collect($this->meses())->map(fn ($m) => ['mes' => $m, 'valor' => round((float) ($campo
            ? $ordenes->filter(fn ($o) => $o->created_at->format('Y-m') === $m)->sum(fn ($o) => (float) $o->{$campo})
            : $ordenes->filter(fn ($o) => $o->created_at->format('Y-m') === $m)->count()), 2)])->all();
    }

    /**
     * Centro de control (JCB):
     *  - Valor transado: suma del valor de la mercadería (cantidad x precio) de las órdenes.
     *  - Ingreso JCB: suma del monto JCB congelado en cada orden (comisión A + margen B, P-03).
     *  - Pipeline: suma de precio x cantidad de las cotizaciones Respondidas.
     *  - Alertas: anticipos Pendiente o En verificación, cotizaciones Solicitadas, órdenes con riesgo o atraso,
     *    incidencias Abiertas, mensajes del chat Pendientes de revisión y productos En revisión.
     *  - Embudo: Solicitudes, Cotizadas (con precio), Aceptadas, Con anticipo confirmado (Comprometido o Aplicado),
     *    En producción o más (hito 1 o más), Entregadas; % sobre la etapa anterior.
     *  - Red: carga = unidades en producción (etapas 1 a 4) / capacidad del plan, igual que Planificación; Resp. = horas promedio entre solicitud y
     *    respuesta; Cumpl. = % de hitos registrados en o antes de su fecha plan (P-21).
     */
    public function centroControl(): array
    {
        $ordenes = Orden::vigentes()->with(['hitos', 'casos', 'anticipo', 'fabricante:id,razon_social', 'comprador:id,razon_social'])->get();
        $cotizaciones = Cotizacion::with(['fabricante:id,razon_social', 'comprador:id,razon_social'])->get();
        $valor = round((float) $ordenes->sum('valor_mercaderia'), 2);
        $ingreso = round((float) $ordenes->sum('monto_jcb'), 2);
        $respondidas = $cotizaciones->where('estado', Cotizacion::RESPONDIDA);

        return [
            'indicadores' => [
                'valor_transado' => $valor, 'ordenes' => $ordenes->count(),
                'ingreso_jcb' => $ingreso, 'ingreso_pct' => $valor > 0 ? round($ingreso / $valor * 100, 1) : 0,
                'pipeline' => round((float) $respondidas->sum(fn ($q) => (float) $q->total()), 2), 'por_aceptar' => $respondidas->count(),
            ],
            'alertas' => $this->alertas($ordenes, $cotizaciones),
            'embudo' => $this->embudo($cotizaciones, $ordenes),
            'valor_por_mes' => $this->serie($ordenes, 'valor_mercaderia'),
            'red' => $this->red($ordenes, $cotizaciones),
            'actividad' => Bitacora::orderByDesc('fecha')->orderByDesc('id')->limit(6)->get(['fecha', 'usuario', 'accion', 'modulo']),
            'fase2' => $this->fase2($ordenes, null, null),
        ];
    }

    /**
     * Indicadores de la Fase 2 (D-22, P-59, P-62). Con rango, los cobros y las consultas se filtran por su fecha;
     * las órdenes ya vienen filtradas.
     *  - Cumplimiento de plazos: entregadas (hito 6 con fecha real) hasta su fecha comprometida (creación + plazo en días) / entregadas.
     *  - Reclamos: abiertos (Abierto o En análisis) y vencidos (pasado su plazo).
     *  - Consolidados en curso: En preparación o En tránsito. Publicidad activa: aprobada y dentro de sus fechas hoy.
     *  - Modalidad A frente a B: cantidad y valor de la mercadería.
     *  - Cobros aprobados de membresía y de publicidad, y consultas del asistente (sin respuesta, derivadas).
     */
    public function fase2(Collection $ordenes, ?string $desde, ?string $hasta): array
    {
        $rango = fn ($q, string $campo) => $q->when($desde, fn ($x) => $x->whereDate($campo, '>=', $desde))->when($hasta, fn ($x) => $x->whereDate($campo, '<=', $hasta));
        $ordenes->loadMissing('hitos');
        $entregadas = $ordenes->filter(fn ($o) => $o->hitos->firstWhere('numero', 6)?->fecha_real !== null);
        $aTiempo = $entregadas->filter(fn ($o) => $o->hitos->firstWhere('numero', 6)->fecha_real->startOfDay()
            ->lte($o->created_at->copy()->startOfDay()->addDays((int) ($o->plazo_dias ?: 0))));
        $casos = Caso::whereIn('estado', Caso::EN_CURSO)->whereIn('orden_id', $ordenes->pluck('id'))->get();
        $cobros = $rango(\App\Models\Cobro::where('estado', \App\Models\Cobro::APROBADO), 'resuelto_at')->get(['concepto', 'monto']);
        $consultas = $rango(\App\Models\ConsultaAsistente::query(), 'created_at');

        return [
            'cumplimiento' => ['pct' => $entregadas->isEmpty() ? null : (int) round($aTiempo->count() / $entregadas->count() * 100),
                'a_tiempo' => $aTiempo->count(), 'entregadas' => $entregadas->count()],
            'reclamos' => ['abiertos' => $casos->count(), 'vencidos' => $casos->filter(fn ($c) => $c->vencido())->count()],
            'consolidados_en_curso' => \App\Models\Consolidado::whereIn('estado', [\App\Models\Consolidado::EN_PREPARACION, \App\Models\Consolidado::EN_TRANSITO])->count(),
            'modalidad' => collect(['A', 'B'])->mapWithKeys(fn ($m) => [$m => ['ordenes' => $ordenes->where('modalidad', $m)->count(),
                'valor' => round((float) $ordenes->where('modalidad', $m)->sum('valor_mercaderia'), 2)]]),
            'cobros' => collect(['membresia', 'publicidad'])->mapWithKeys(fn ($c) => [$c => ['cantidad' => $cobros->where('concepto', $c)->count(),
                'monto' => round((float) $cobros->where('concepto', $c)->sum('monto'), 2)]]),
            'publicidad_activa' => \App\Models\ContratacionPublicidad::vigentes()->count(),
            'asistente' => ['consultas' => (clone $consultas)->count(), 'sin_respuesta' => (clone $consultas)->whereNull('conocimiento_id')->count(),
                'derivadas' => (clone $consultas)->whereNotNull('ticket_id')->count()],
        ];
    }

    private function alertas(Collection $ordenes, Collection $cotizaciones): array
    {
        $al = collect();
        Anticipo::with('comprador:id,razon_social')->whereIn('estado', [Anticipo::PENDIENTE, Anticipo::EN_VERIFICACION])->get()
            ->each(fn ($a) => $al->push(['severidad' => 'alta', 'titulo' => "Anticipo {$a->codigo} por verificar", 'detalle' => \App\Support\Formato::monto($a->monto)." · {$a->comprador->razon_social} · {$a->estado}", 'ruta' => '/advance-control', 'accion' => 'Verificar']));
        $ordenes->filter(fn ($o) => $o->saldoPorConfirmar())
            ->each(fn ($o) => $al->push(['severidad' => 'alta', 'titulo' => "Saldo de {$o->codigo} por confirmar", 'detalle' => \App\Support\Formato::monto($o->saldo_monto)." · {$o->comprador->razon_social}", 'ruta' => '/advance-control', 'accion' => 'Confirmar']));
        $cotizaciones->where('estado', Cotizacion::SOLICITADA)
            ->each(fn ($q) => $al->push(['severidad' => 'media', 'titulo' => "Cotización {$q->codigo} sin responder", 'detalle' => "{$q->fabricante->razon_social} · solicitada el {$q->created_at->format('d/m/Y')}", 'ruta' => '/cotizaciones', 'accion' => 'Ver']));
        $ordenes->filter(fn ($o) => in_array($this->riesgo->de($o)['tipo'], ['atrasada', 'riesgo'], true))->each(function ($o) use ($al) {
            $r = $this->riesgo->de($o);
            $al->push(['severidad' => $r['tipo'] === 'atrasada' ? 'alta' : 'media', 'titulo' => "Orden {$o->codigo} fuera de plan", 'detalle' => "{$r['etiqueta']} · {$o->fabricante->razon_social} · {$o->etapa()}", 'ruta' => "/ordenes/{$o->id}", 'accion' => 'Abrir']);
        });
        Caso::with('orden:id,codigo')->whereIn('estado', Caso::EN_CURSO)->orderBy('plazo_at')->get()
            ->each(fn ($c) => $al->push(['severidad' => $c->vencido() || $c->tipo === Caso::CANCELACION ? 'alta' : 'media',
                'titulo' => "{$c->tipo} {$c->codigo} en {$c->orden->codigo}".($c->vencido() ? ' · plazo vencido' : ''),
                'detalle' => \Illuminate\Support\Str::limit($c->motivo, 90)." · responder hasta el {$c->plazo_at->format('d/m/Y')}", 'ruta' => "/casos/{$c->id}", 'accion' => 'Abrir']));
        $retenidos = ChatMensaje::where('estado', ChatMensaje::PENDIENTE)->count();
        if ($retenidos) {
            $al->push(['severidad' => 'baja', 'titulo' => "{$retenidos} mensaje(s) retenido(s) en el chat", 'detalle' => 'Pendientes de revisión por JCB', 'ruta' => '/chat-revision', 'accion' => 'Revisar']);
        }
        \App\Models\Cobro::with('empresa')->where('concepto', \App\Models\Cobro::MEMBRESIA)->where('estado', \App\Models\Cobro::PENDIENTE)->get()
            ->each(fn ($c) => $al->push(['severidad' => 'media', 'titulo' => "Pago de membresía {$c->codigo} por verificar", 'detalle' => \App\Support\Formato::monto($c->monto)." · {$c->empresa?->razon_social}", 'ruta' => '/membresias', 'accion' => 'Verificar']));
        \App\Models\ContratacionPublicidad::with(['fabricante', 'espacio'])->where('estado', \App\Models\ContratacionPublicidad::SOLICITADO)->get()
            ->each(fn ($c) => $al->push(['severidad' => 'baja', 'titulo' => "Publicidad {$c->codigo} por aprobar", 'detalle' => "{$c->espacio->nombre} · {$c->fabricante?->razon_social}", 'ruta' => '/publicidad', 'accion' => 'Revisar']));
        Producto::with('fabricante:id,razon_social')->where('estado', Producto::EN_REVISION)->get()
            ->each(fn ($p) => $al->push(['severidad' => 'baja', 'titulo' => "Producto por moderar: {$p->nombre}", 'detalle' => $p->fabricante->razon_social, 'ruta' => '/catalogo-videos', 'accion' => 'Moderar']));

        $orden = ['alta' => 0, 'media' => 1, 'baja' => 2];

        return $al->sortBy(fn ($a) => $orden[$a['severidad']])->values()->all();
    }

    private function embudo(Collection $cotizaciones, Collection $ordenes): array
    {
        $etapas = [
            ['Solicitudes', $cotizaciones->count()],
            ['Cotizadas', $cotizaciones->whereNotNull('precio_unitario')->count()],
            ['Aceptadas', $cotizaciones->where('estado', Cotizacion::ACEPTADA)->count()],
            ['Con anticipo confirmado', $ordenes->filter(fn ($o) => in_array($o->anticipo?->estado, [Anticipo::COMPROMETIDO, Anticipo::APLICADO, Anticipo::CERRADO], true))->count()],
            ['En producción o más', $ordenes->where('hito_actual', '>=', 1)->count()],
            ['Entregadas', $ordenes->where('hito_actual', 6)->count()],
        ];

        return collect($etapas)->map(fn ($e, $i) => ['etapa' => $e[0], 'cantidad' => $e[1],
            'pct_anterior' => $i === 0 ? null : ($etapas[$i - 1][1] > 0 ? round($e[1] / $etapas[$i - 1][1] * 100) : 0)])->all();
    }

    private function red(Collection $ordenes, Collection $cotizaciones): array
    {
        $hitos = OrdenHito::whereNotNull('fecha_real')->get(['orden_id', 'fecha_plan', 'fecha_real'])->groupBy(fn ($h) => $ordenes->firstWhere('id', $h->orden_id)?->fabricante_id);

        return Fabricante::where('estado', Fabricante::APROBADO)->with('plan:id,nombre,capacidad_mensual')->orderBy('razon_social')->get()->map(function ($f) use ($ordenes, $cotizaciones, $hitos) {
            // E14: misma regla que Planificación (IndicadoresService::capacidad: unidades en etapas 1 a 4).
            $cap = $this->indicadores->capacidad($ordenes->where('fabricante_id', $f->id), $f->plan?->capacidad_mensual);
            $resp = $cotizaciones->where('fabricante_id', $f->id)->whereNotNull('respondida_at');
            $hf = $hitos->get($f->id, collect());

            return [
                'fabricante' => $f->razon_social, 'carga' => $cap['en_produccion'], 'capacidad' => $cap['capacidad'], 'uso' => $cap['uso'], 'nivel' => $cap['nivel'],
                'respuesta_horas' => $resp->isEmpty() ? null : round($resp->avg(fn ($q) => $q->created_at->diffInMinutes($q->respondida_at) / 60), 1),
                'cumplimiento' => $hf->isEmpty() ? null : (int) round($hf->filter(fn ($h) => $h->fecha_real->startOfDay()->lte($h->fecha_plan))->count() / $hf->count() * 100),
            ];
        })->values()->all();
    }

    /**
     * Reportes (4.5), con rango de fechas opcional sobre la fecha de creación:
     *  Volumen operado = valor transado; Ingreso JCB = monto JCB; Conversión = cotizaciones Aceptadas / total;
     *  Reclamos en curso (P-57); Órdenes por mes; Fabricantes aprobados por plan; Modalidad A vs B; Top 5 por calificación.
     */
    public function reportes(?string $desde, ?string $hasta): array
    {
        $rango = fn ($q) => $q->when($desde, fn ($x) => $x->whereDate('created_at', '>=', $desde))->when($hasta, fn ($x) => $x->whereDate('created_at', '<=', $hasta));
        $ordenes = $rango(Orden::query())->get();
        $vigentes = $ordenes->whereNull('cancelada_at');
        $cotizaciones = $rango(Cotizacion::query())->get();
        $aprobados = Fabricante::where('estado', Fabricante::APROBADO)->with('plan:id,nombre,orden')->get();
        $cal = $this->calificaciones->resumen($aprobados->pluck('id')->all());

        return [
            'indicadores' => [
                'volumen' => round((float) $vigentes->sum('valor_mercaderia'), 2), 'ordenes' => $vigentes->count(),
                'ingreso_jcb' => round((float) $vigentes->sum('monto_jcb'), 2), 'canceladas' => $ordenes->count() - $vigentes->count(),
                'conversion' => $cotizaciones->count() ? (int) round($cotizaciones->where('estado', Cotizacion::ACEPTADA)->count() / $cotizaciones->count() * 100) : 0,
                'cotizaciones' => $cotizaciones->count(),
                'reclamos_en_curso' => Caso::whereIn('estado', Caso::EN_CURSO)->whereIn('orden_id', $ordenes->pluck('id'))->count(),
            ],
            'ordenes_por_mes' => $this->serie($vigentes, null),
            'fabricantes_por_plan' => $aprobados->groupBy(fn ($f) => $f->plan->nombre)->map(fn ($l, $plan) => ['plan' => $plan, 'cantidad' => $l->count(), 'orden' => $l->first()->plan->orden])
                ->sortBy('orden')->values()->map(fn ($x) => ['plan' => $x['plan'], 'cantidad' => $x['cantidad']]),
            'modalidad' => ['A' => $vigentes->where('modalidad', 'A')->count(), 'B' => $vigentes->where('modalidad', 'B')->count()],
            'fase2' => $this->fase2($vigentes, $desde, $hasta),
            'top_fabricantes' => $aprobados->filter(fn ($f) => $cal[$f->id]['promedio'] !== null)
                ->sortByDesc(fn ($f) => [$cal[$f->id]['promedio'], $cal[$f->id]['entregados']])->take(5)
                ->map(fn ($f) => ['fabricante' => $f->razon_social] + $cal[$f->id])->values(),
            'detalle' => $ordenes->load(['comprador:id,razon_social', 'fabricante:id,razon_social'])->sortByDesc('id')->map(fn ($o) => [
                'codigo' => $o->codigo, 'fecha' => $o->created_at->toDateString(), 'comprador' => $o->comprador->razon_social, 'comprador_id' => $o->comprador_id, 'fabricante' => $o->fabricante->razon_social, 'fabricante_id' => $o->fabricante_id,
                'modalidad' => $o->modalidad, 'valor' => (float) $o->valor_mercaderia, 'monto_jcb' => (float) $o->monto_jcb, 'total' => (float) $o->total_comprador, 'etapa' => $o->etapa(),
            ])->values(),
        ];
    }

    /**
     * Inicio del comprador (4.6): cotizaciones del mes / límite del plan; órdenes en curso (hito < 6) / total;
     * por aceptar = cotizaciones Respondidas; anticipos activos = suma Pendiente, En verificación, Confirmado, Comprometido;
     * compras por mes = total de sus órdenes por mes.
     */
    public function inicioComprador(Comprador $c): array
    {
        $ordenes = Orden::where('comprador_id', $c->id)->vigentes()->with(['producto:id,nombre', 'hitos', 'casos'])->latest('id')->get();
        $respondidas = Cotizacion::where('comprador_id', $c->id)->where('estado', Cotizacion::RESPONDIDA)->with('producto:id,nombre')->latest('id')->get();
        $favoritos = $c->favoritos()->pluck('productos.id')->all();

        return [
            'empresa' => ['razon_social' => $c->razon_social, 'ciudad' => $c->ciudad, 'contacto' => $c->contacto],
            'indicadores' => [
                'cotizaciones_mes' => $this->cotizaciones->usadasEnElMes($c), 'limite' => $c->plan->limite_cotizaciones_mes, 'plan' => $c->plan->nombre,
                'ordenes_en_curso' => $ordenes->where('hito_actual', '<', 6)->count(), 'ordenes' => $ordenes->count(),
                'por_aceptar' => $respondidas->count(),
                'anticipos_activos' => round((float) Anticipo::where('comprador_id', $c->id)
                    ->whereIn('estado', [Anticipo::PENDIENTE, Anticipo::EN_VERIFICACION, Anticipo::CONFIRMADO, Anticipo::COMPROMETIDO])->sum('monto'), 2),
            ],
            'compras_por_mes' => $this->serie($ordenes, 'total_comprador'),
            'favoritos' => $this->catalogo->visibles()->whereIn('productos.id', $favoritos)->limit(3)->get()->map(fn ($p) => $this->catalogo->tarjeta($p, $favoritos)),
            'recomendados' => $this->catalogo->recomendados($c, 4),
            'ordenes' => $ordenes->take(4)->map(fn ($o) => ['id' => $o->id, 'codigo' => $o->codigo, 'producto' => $o->producto->nombre, 'producto_id' => $o->producto_id,
                'logistica' => Orden::LOGISTICA[$o->hito_actual], 'hito' => $o->hito_actual])->values(),
            'por_aceptar' => $respondidas->take(5)->map(fn ($q) => ['id' => $q->id, 'codigo' => $q->codigo, 'producto' => $q->producto->nombre, 'producto_id' => $q->producto_id,
                'precio' => $q->precioSinImpuesto(), 'plazo_dias' => $q->plazo_dias])->values(),
            'referidos' => $this->resumenReferidos($c),
        ];
    }

    /**
     * Inicio del fabricante (4.6): solicitudes nuevas = cotizaciones Solicitadas; órdenes activas / total;
     * productos / límite del plan; calificación (CalificacionService); ventas por mes = valor de su mercadería;
     * más vistos = vistas del mes (producto_vistas) y cotizaciones del mes por producto.
     */
    public function inicioFabricante(Fabricante $f): array
    {
        $ordenes = Orden::where('fabricante_id', $f->id)->get();
        $solicitudes = Cotizacion::where('fabricante_id', $f->id)->where('estado', Cotizacion::SOLICITADA)->with(['producto:id,nombre', 'comprador:id,ciudad'])->latest('id')->get();
        $productos = Producto::where('fabricante_id', $f->id)->with('imagenes')->get();
        $inicioMes = now()->startOfMonth();
        $vistas = ProductoVista::whereIn('producto_id', $productos->pluck('id'))->where('fecha', '>=', $inicioMes)->selectRaw('producto_id, COUNT(*) as n')->groupBy('producto_id')->pluck('n', 'producto_id');
        $cotizadas = Cotizacion::where('fabricante_id', $f->id)->where('created_at', '>=', $inicioMes)->selectRaw('producto_id, COUNT(*) as n')->groupBy('producto_id')->pluck('n', 'producto_id');

        return [
            'empresa' => ['razon_social' => $f->razon_social, 'rubro' => $f->rubro, 'punto_produccion' => $f->punto_produccion],
            'indicadores' => [
                'solicitudes' => $solicitudes->count(),
                'ordenes_activas' => $ordenes->where('hito_actual', '<', 6)->count(), 'ordenes' => $ordenes->count(),
                'productos' => $productos->count(), 'limite_productos' => $f->plan->limite_productos, 'plan' => $f->plan->nombre,
                'calificacion' => $this->calificaciones->de($f->id),
            ],
            'ventas_por_mes' => $this->serie($ordenes, 'valor_mercaderia'),
            'mas_vistos' => $productos->sortByDesc(fn ($p) => [$vistas[$p->id] ?? 0, $cotizadas[$p->id] ?? 0])->take(4)->map(fn ($p) => [
                'id' => $p->id, 'nombre' => $p->nombre, 'imagen' => ($i = $p->imagenes->first()) ? $this->media->urlImagen($i) : null,
                'vistas' => (int) ($vistas[$p->id] ?? 0), 'cotizaciones' => (int) ($cotizadas[$p->id] ?? 0)])->values(),
            'solicitudes' => $solicitudes->take(5)->map(fn ($q) => ['id' => $q->id, 'codigo' => $q->codigo, 'producto' => $q->producto->nombre, 'producto_id' => $q->producto_id,
                'cantidad' => $q->cantidad, 'ciudad' => $q->comprador->ciudad])->values(),
            'plan' => ['nombre' => $f->plan->nombre, 'video_max_segundos' => $f->plan->video_max_segundos, 'nivel_recomendacion' => $f->plan->nivel_recomendacion],
            'referidos' => $this->resumenReferidos($f),
        ];
    }

    /** Banner de Recomienda y gana en el Inicio (mismas reglas que la pantalla del programa). */
    private function resumenReferidos($empresa): array
    {
        $tipo = $empresa instanceof Comprador ? 'comprador' : 'fabricante';
        $puntos = $this->referidos->puntos($empresa);
        $proximo = \App\Models\Premio::where('activo', true)->where('puntos', '>', $puntos)->orderBy('puntos')->get()->first(fn ($p) => $p->aplicaA($tipo));

        return ['puntos' => $puntos, 'nivel' => $this->referidos->nivel($empresa),
            'proximo' => $proximo ? ['nombre' => $proximo->nombre, 'faltan' => $proximo->puntos - $puntos] : null,
            'premio_hasta' => $empresa->premio_hasta?->toDateString(), 'plan' => $empresa->plan->nombre, 'plan_base' => $empresa->planBase?->nombre];
    }
}
