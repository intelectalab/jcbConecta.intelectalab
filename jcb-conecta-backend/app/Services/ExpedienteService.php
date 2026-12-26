<?php

namespace App\Services;

use App\Models\Anticipo;
use App\Models\Bitacora;
use App\Models\Orden;
use App\Models\User;

/**
 * Expediente 360° de la orden. Lo que ve cada rol (P-34):
 *  - JCB: todo (costeo, comisión o margen, auditoría).
 *  - Comprador: su total; la comisión solo en modalidad A (en B el margen de reventa es interno).
 *  - Fabricante: el valor de su mercadería; nunca montos de JCB.
 */
class ExpedienteService
{
    public function __construct(
        private readonly RiesgoService $riesgo,
        private readonly MediaService $media,
        private readonly OrdenService $ordenes,
        private readonly CalificacionService $calificaciones,
        private readonly CasoService $casos,
        private readonly TributoService $tributos,
    ) {}

    /** Fila de la lista de órdenes, según quién la ve. */
    public function fila(Orden $o, ?string $parte): array
    {
        $img = $o->producto->imagenes->first();

        return [
            'id' => $o->id, 'codigo' => $o->codigo, 'fecha' => $o->created_at, 'comprador' => $o->comprador->razon_social, 'comprador_id' => $o->comprador_id,
            'fabricante' => $o->fabricante->razon_social, 'fabricante_id' => $o->fabricante_id, 'producto' => $o->producto->nombre, 'producto_id' => $o->producto_id, 'imagen' => $img ? $this->media->urlImagen($img) : null,
            'cantidad' => $o->cantidad, 'total' => $this->totalPara($o, $parte), 'modalidad' => $o->modalidad,
            'hito' => $o->hito_actual, 'etapa' => $o->etapa(), 'entrega_prometida' => $this->riesgo->entregaPrometida($o),
            'riesgo' => $this->riesgo->de($o), 'casos_en_curso' => $o->casos->filter->enCurso()->count(), 'cancelada' => $o->estaCancelada(),
        ];
    }

    /** Total que corresponde mostrar: comprador y JCB ven lo que paga el comprador; el fabricante, el valor de su mercadería. */
    public function totalPara(Orden $o, ?string $parte): float
    {
        return (float) ($parte === 'fabricante' ? $o->valor_mercaderia : $o->total_comprador);
    }

    public function detalle(Orden $o, User $user): array
    {
        $parte = $this->ordenes->parte($user);
        $esJcb = $parte === null;
        $o->loadMissing(['cotizacion', 'producto.categoria', 'recepcion', 'calificacion', 'evidencias', 'terminos', 'comprador.plan', 'fabricante']);
        $an = $this->anticipoDe($o);

        return [
            'id' => $o->id, 'codigo' => $o->codigo, 'fecha' => $o->created_at, 'parte' => $parte,
            'cotizacion' => $o->cotizacion->codigo, 'cotizacion_id' => $o->cotizacion_id, 'producto' => ['id' => $o->producto_id, 'nombre' => $o->producto->nombre, 'categoria' => $o->producto->categoria?->nombre,
                'tallas' => $o->producto->tallas, 'imagen' => ($i = $o->producto->imagenes->first()) ? $this->media->urlImagen($i) : null],
            'comprador' => ['id' => $o->comprador_id, 'razon_social' => $o->comprador->razon_social, 'ciudad' => $o->comprador->ciudad, 'plan' => $o->comprador->plan->nombre],
            'fabricante' => ['id' => $o->fabricante_id, 'razon_social' => $o->fabricante->razon_social, 'rubro' => $o->fabricante->rubro, 'calificacion' => $this->calificaciones->de($o->fabricante_id)],
            'cantidad' => $o->cantidad, 'incoterm' => $o->incoterm, 'condicion_pago' => $o->condicion_pago, 'plazo_dias' => $o->plazo_dias,
            'modalidad' => ['clave' => $o->modalidad, 'nombre' => Orden::MODALIDADES[$o->modalidad],
                'porcentaje' => $esJcb || ($parte === 'comprador' && $o->modalidad === 'A') ? (float) $o->porcentaje_jcb : null,
                'monto_jcb' => $esJcb || ($parte === 'comprador' && $o->modalidad === 'A') ? (float) $o->monto_jcb : null],
            'montos' => [
                'precio_unitario' => $parte === 'fabricante' || $esJcb ? $o->precioSinImpuesto() : round((float) $o->total_comprador / $o->cantidad, 4),
                'valor_mercaderia' => $parte === 'comprador' ? null : (float) $o->valor_mercaderia,
                'total_comprador' => $parte === 'fabricante' ? null : (float) $o->total_comprador,
            ],
            'hito' => $o->hito_actual, 'etapa' => $o->etapa(), 'logistica' => $o->estaCancelada() ? Orden::CANCELADA : Orden::LOGISTICA[$o->hito_actual],
            'riesgo' => $this->riesgo->de($o), 'entrega_prometida' => $this->riesgo->entregaPrometida($o),
            // E7 (P-34): el fabricante no recibe el anticipo del comprador (monto, % sobre el total ni referencia).
            'anticipo' => $an && $parte !== 'fabricante' ? ['codigo' => $an->codigo, 'monto' => (float) $an->monto, 'estado' => $an->estado, 'referencia' => $an->referencia,
                'fecha' => $an->fecha_pago?->toDateString(), 'porcentaje' => $o->total_comprador > 0 ? round($an->monto / $o->total_comprador * 100) : 0] : null,
            'anticipo_sugerido' => $parte === 'fabricante' ? null : $o->anticipoSugerido(),
            'porcentaje_anticipo' => $o->porcentajeAnticipo(),
            'hitos' => $this->hitos($o),
            'evidencias' => $o->evidencias->map(fn ($e) => ['id' => $e->id, 'hito' => $e->hito, 'tipo' => $e->tipo, 'nombre' => $e->nombre_original,
                'url' => $this->media->urlEvidencia($e), 'fecha' => $e->created_at]),
            // P-57: casos de la orden. El comprador no ve los que el fabricante abrió ante JCB.
            'casos' => $o->casos->reject(fn ($c) => $parte === 'comprador' && $c->abierto_por === 'fabricante')
                ->map(fn ($c) => ['id' => $c->id, 'codigo' => $c->codigo, 'tipo' => $c->tipo, 'estado' => $c->estado, 'plazo' => $c->plazo_at->toDateString(), 'vencido' => $c->vencido(), 'fecha' => $c->created_at])->values(),
            'cancelada_at' => $o->cancelada_at,
            'recepcion' => $o->recepcion?->only('fecha', 'bultos', 'peso_kg', 'estado', 'observaciones'),
            'calificacion' => $o->calificacion?->only('estrellas', 'comentario'),
            'terminos' => ['textos' => $o->textosTerminos(), 'horas_incidencia' => $o->horasIncidencia(), 'aceptaciones' => collect(['comprador', 'fabricante'])->mapWithKeys(fn ($p) => [$p => ($t = $o->terminos->firstWhere('parte', $p)) ? ['fecha' => $t->aceptado_at, 'ip' => $esJcb ? $t->ip : null] : null])],
            'pagos' => $parte === 'fabricante' ? null : $this->pagos($o, $esJcb),
            // D-36: estimado de impuestos con las tasas de JCB. El fabricante no lo ve.
            'impuestos' => $parte === 'fabricante' ? null : $this->tributos->deOrden($o),
            'costeo' => $esJcb ? $this->costeo($o) : null,
            'documentos' => $this->documentos($o, $parte),
            'auditoria' => $esJcb ? $this->auditoria($o) : null,
            'historial' => $this->historial($o, $parte),
            'permisos' => $this->permisos($o, $user, $parte),
        ];
    }

    private function hitos(Orden $o): array
    {
        return $o->hitos->map(function ($h) use ($o) {
            $fin = $h->fecha_real ?? ($h->numero === $o->hito_actual + 1 ? now() : null);

            return [
                'numero' => $h->numero, 'nombre' => Orden::ETAPAS[$h->numero], 'responsable' => Orden::RESPONSABLE[$h->numero],
                'plan' => $h->fecha_plan->toDateString(), 'real' => $h->fecha_real?->toDateString(),
                'desvio' => $fin ? (int) $h->fecha_plan->diffInDays($fin->copy()->startOfDay(), false) : null,
                'estado' => $h->numero <= $o->hito_actual ? Orden::HITO_COMPLETADO : ($h->numero === $o->hito_actual + 1 ? Orden::HITO_EN_CURSO : Orden::HITO_PENDIENTE),
            ];
        })->all();
    }

    /** Anticipo comprometido a la orden o, si aún no se vincula, el que el comprador registró para ella. */
    private function anticipoDe(Orden $o): ?Anticipo
    {
        return $o->anticipo ?? Anticipo::where('orden_sugerida_id', $o->id)
            ->whereIn('estado', [Anticipo::PENDIENTE, Anticipo::EN_VERIFICACION, Anticipo::CONFIRMADO])->latest('id')->first();
    }

    /** Cronograma de pagos del comprador: anticipo según la condición de pago y saldo contra despacho. */
    private function pagos(Orden $o, bool $interno): array
    {
        $pct = $o->porcentajeAnticipo();
        $an = $this->anticipoDe($o);
        $filas = [[
            'concepto' => "Anticipo ({$pct} %)", 'vence' => $o->created_at->copy()->addDays(2)->toDateString(), 'monto' => $o->anticipoRecibido() ?: $o->anticipoSugerido(),
            'estado' => $an?->estado ?? Anticipo::PENDIENTE, 'detalle' => $an ? "{$an->codigo} · {$an->referencia}" : null,
        ]];
        if ($pct < 100) {
            $pagado = $o->saldo_pagado_at || ($o->anticipoRecibido() && $o->montoSaldo() <= 0);
            $filas[] = ['concepto' => 'Saldo contra despacho', 'vence' => $o->hitos->firstWhere('numero', 4)?->fecha_plan?->toDateString(),
                'monto' => $o->montoSaldo(),
                'estado' => $pagado ? Orden::SALDO_PAGADO : ($o->saldoPorConfirmar() ? Orden::SALDO_POR_CONFIRMAR : ($o->hito_actual >= 4 ? Orden::SALDO_POR_COBRAR : Orden::SALDO_PROGRAMADO)), 'detalle' => $o->saldo_referencia];
        }
        $cubierto = $an?->recibido() ? (float) $an->monto : 0;

        $neto = round((float) $o->total_comprador - $cubierto - ($o->saldo_pagado_at ? $o->montoSaldo() : 0), 2);

        return ['filas' => $filas, 'cubierto' => $cubierto, 'pendiente' => max(0, $neto), 'a_favor' => max(0, -$neto), 'saldo' => $o->montoSaldo(),
            // D-34: lo que otra persona de JCB debe confirmar; el comprador solo ve el estado.
            'por_confirmar' => $interno && $o->saldoPorConfirmar() ? ['monto' => (float) $o->saldo_monto, 'referencia' => $o->saldo_referencia,
                'fecha' => $o->saldo_registrado_at, 'registrado_por' => $o->saldoRegistradoPor?->name] : null];
    }

    /**
     * Costeo referencial (solo JCB). Flete y seguro se suman solo si el Incoterm los incluye (P-23):
     * "CIF La Guaira" los incluye; "Puesto en almacén JCB Lima" y "FOB Callao" no; sin Incoterm se muestran como referencia.
     */
    public function costeo(Orden $o): array
    {
        ['kg' => $kg, 'flete' => $flete, 'seguro' => $seguro] = $this->tributos->logistica($o->cantidad, (float) $o->total_comprador);
        $incluye = in_array($o->incoterm, [null, 'CIF La Guaira'], true);
        $puesto = round((float) $o->total_comprador + ($incluye ? $flete + $seguro : 0), 2);

        return [
            'valor_mercaderia' => (float) $o->valor_mercaderia, 'etiqueta_jcb' => $o->modalidad === 'A' ? 'Comisión de intermediación JCB' : 'Margen de trading JCB',
            'monto_jcb' => (float) $o->monto_jcb, 'total_mercaderia' => (float) $o->total_comprador, 'kg' => $kg,
            'flete' => $flete, 'seguro' => $seguro, 'incluye_logistica' => $incluye, 'costo_puesto' => $puesto,
            'costo_unitario' => round($puesto / $o->cantidad, 4),
            'resultado_jcb_pct' => $o->valor_mercaderia > 0 ? round($o->monto_jcb / $o->valor_mercaderia * 100, 2) : 0,
        ];
    }

    private function documentos(Orden $o, ?string $parte): array
    {
        $an = $o->anticipo;
        $docs = [
            ['clave' => 'proforma', 'nombre' => "Proforma de la cotización {$o->cotizacion->codigo}", 'disponible' => $parte !== 'fabricante', 'tipo' => 'pdf'],
            ['clave' => 'orden_compra', 'nombre' => "Orden de compra {$o->codigo}", 'disponible' => $parte !== 'comprador', 'tipo' => 'pdf'],
            ['clave' => 'comprobante_anticipo', 'nombre' => 'Comprobante de anticipo', 'disponible' => $parte !== 'fabricante' && $an?->comprobante_ruta !== null && $an->recibido(), 'tipo' => 'anticipo', 'anticipo_id' => $an?->id],
            ['clave' => 'evidencias', 'nombre' => 'Fotos y video de producción ('.$o->evidencias->whereIn('tipo', ['foto', 'video'])->count().')', 'disponible' => $o->evidencias->whereIn('tipo', ['foto', 'video'])->isNotEmpty(), 'tipo' => 'evidencias'],
            ['clave' => 'informe_calidad', 'nombre' => 'Informe de control de calidad', 'disponible' => $o->evidencias->where('tipo', 'documento')->isNotEmpty(), 'tipo' => 'evidencias'],
            ['clave' => 'acta_recepcion', 'nombre' => 'Acta de recepción en JCB', 'disponible' => $o->recepcion !== null && $parte !== 'fabricante', 'tipo' => 'pdf'],
            ['clave' => 'guia_remision', 'nombre' => 'Guía de remisión Gamarra', 'disponible' => $o->hito_actual >= 4, 'tipo' => 'pdf'],
            ['clave' => 'packing_list', 'nombre' => 'Packing list', 'disponible' => $o->hito_actual >= 4, 'tipo' => 'pdf'],
            ['clave' => 'factura_comercial', 'nombre' => 'Factura comercial (informativa)', 'disponible' => $o->hito_actual >= 4, 'tipo' => 'pdf'],
            ['clave' => 'constancia_entrega', 'nombre' => 'Constancia de entrega', 'disponible' => $o->hito_actual === 6, 'tipo' => 'pdf'],
        ];

        // El fabricante no ve la proforma ni el acta; el comprador no ve la orden de compra al fabricante.
        return array_values(array_filter($docs, fn ($d) => ! ($parte === 'fabricante' && in_array($d['clave'], ['proforma', 'comprobante_anticipo', 'acta_recepcion', 'packing_list', 'factura_comercial'], true))
            && ! ($parte === 'comprador' && $d['clave'] === 'orden_compra')));
    }

    /** Bitácora de la orden: eventos de la orden, su cotización y su anticipo. */
    /**
     * V4 (D-28): historial que ven las tres partes. Sale de los datos de la orden, no de la bitácora: así ninguna
     * parte recibe montos, pagos ni acciones internas que no le corresponden (P-34). «quien» es la parte; JCB ve además
     * la bitácora completa con el nombre de cada usuario.
     */
    private function historial(Orden $o, ?string $parte): array
    {
        $partes = ['comprador' => 'Comprador', 'fabricante' => 'Fabricante', 'jcb' => 'JCB'];
        $filas = collect([['fecha' => $o->created_at, 'texto' => "Orden creada al aceptar la cotización {$o->cotizacion->codigo}", 'quien' => 'Comprador', 'tipo' => 'orden']]);
        foreach ($o->terminos as $t) {
            $filas->push(['fecha' => $t->aceptado_at, 'texto' => 'Aceptó los términos de la orden', 'quien' => $partes[$t->parte], 'tipo' => 'terminos']);
        }
        foreach ($o->hitos->whereNotNull('fecha_real') as $h) {
            $filas->push(['fecha' => $h->fecha_real, 'texto' => 'Hito «'.Orden::ETAPAS[$h->numero].'»', 'quien' => Orden::RESPONSABLE[$h->numero], 'tipo' => 'hito']);
        }
        foreach ($o->evidencias as $e) {
            $filas->push(['fecha' => $e->created_at, 'texto' => "Evidencia cargada: {$e->nombre_original}", 'quien' => 'Fabricante', 'tipo' => 'evidencia']);
        }
        foreach ($o->casos->reject(fn ($c) => $parte === 'comprador' && $c->abierto_por === 'fabricante') as $c) {
            $filas->push(['fecha' => $c->created_at, 'texto' => "{$c->tipo} {$c->codigo} abierto".($c->asunto ? ": {$c->asunto}" : ''), 'quien' => $partes[$c->abierto_por], 'tipo' => 'caso']);
            if ($c->resuelto_at) {
                $filas->push(['fecha' => $c->resuelto_at, 'texto' => "{$c->tipo} {$c->codigo}: ".mb_strtolower($c->estado), 'quien' => 'JCB', 'tipo' => 'caso']);
            }
        }
        if ($o->cancelada_at) {
            $filas->push(['fecha' => $o->cancelada_at, 'texto' => 'Orden cancelada', 'quien' => 'JCB', 'tipo' => 'cancelada']);
        }
        if ($o->calificacion) {
            $filas->push(['fecha' => $o->calificacion->created_at, 'texto' => "Calificó al fabricante con {$o->calificacion->estrellas} de 5", 'quien' => 'Comprador', 'tipo' => 'calificacion']);
        }

        return $filas->sortByDesc(fn ($f) => $f['fecha']->timestamp)->values()
            ->map(fn ($f) => ['fecha' => $f['fecha']->toIso8601String()] + $f)->all();
    }

    private function auditoria(Orden $o): array
    {
        $codigos = array_filter([$o->codigo, $o->cotizacion->codigo, $o->anticipo?->codigo, ...$o->casos->pluck('codigo')]);

        return Bitacora::where(fn ($q) => $q->where(fn ($w) => $w->where('entidad_tipo', 'Orden')->where('entidad_id', $o->id))
            ->orWhere(fn ($w) => collect($codigos)->each(fn ($c) => $w->orWhere('accion', 'like', "%{$c}%"))))
            ->orderByDesc('fecha')->orderByDesc('id')->limit(100)->get(['fecha', 'usuario', 'accion', 'modulo'])->all();
    }

    private function permisos(Orden $o, User $user, ?string $parte): array
    {
        $siguiente = $o->hito_actual + 1;
        $esJcbOrdenes = $parte === null && $user->puede('ordenes', 'editar');
        $cancelada = $o->estaCancelada();
        $puedeHito = match (true) {
            in_array($siguiente, [2, 3, 4], true) => $parte === 'fabricante' || $esJcbOrdenes,
            default => false,
        };

        return [
            'hito_siguiente' => $puedeHito && ! $cancelada ? ['numero' => $siguiente, 'nombre' => Orden::ETAPAS[$siguiente]] : null,
            'aceptar_terminos' => $parte !== null && ! $cancelada && ! $o->terminos->contains('parte', $parte),
            'subir_evidencia' => $parte === 'fabricante' && ! $cancelada && $o->hito_actual >= 1 && $o->hito_actual <= 4,
            // P-57: tipos de caso que puede abrir hoy (null = disponible; texto = por qué no).
            'casos' => $this->casos->tiposDisponibles($o, $user),
            'registrar_anticipo' => $parte === 'comprador' && ! $cancelada && $o->anticipo === null && $o->hito_actual === 0
                && ! Anticipo::where('orden_sugerida_id', $o->id)->whereIn('estado', [Anticipo::PENDIENTE, Anticipo::EN_VERIFICACION, Anticipo::CONFIRMADO])->exists(),
            'registrar_saldo' => $parte === null && $o->hito_actual >= 4 && ! $o->saldo_registrado_at && ! $cancelada && $o->montoSaldo() > 0 && $o->motivoNoPuedeSaldo('registrar', $user) === null,
            'confirmar_saldo' => $parte === null && $o->saldoPorConfirmar() && $o->motivoNoPuedeSaldo('confirmar', $user) === null,
            'calificar' => $parte === 'comprador' && $o->hito_actual === 6 && $o->calificacion === null,
            'chat' => $parte !== null,
        ];
    }
}
