<?php

namespace App\Services;

use App\Models\AjusteFabricante;
use App\Models\Inspeccion;
use App\Models\Orden;
use App\Models\PuntoControl;
use App\Models\Recepcion;
use App\Models\User;
use App\Support\Formato;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

/**
 * Recepción con inspección (F2-3, P-53, flujo 3.4). En una sola acción:
 *  1. Recepción con su lote (LT-0001) y hito 5 (P-18).
 *  2. Inspección: unidades recibidas por variante contra las de la orden y resultado de cada punto de control activo.
 *     Queda «Con observaciones» si faltan unidades o algún punto no es conforme; si no, «Conforme».
 *  3. Ingreso al Kardex por variante y lote (P-54).
 *  4. Con observaciones: abre un reclamo de JCB en la orden y, si faltan unidades, propone un ajuste al saldo del
 *     fabricante (faltantes × precio de compra). El ajuste lo aprueba Finanzas en Pagos (P-47).
 */
class InspeccionService
{
    public function __construct(
        private readonly OrdenService $ordenes,
        private readonly AlmacenService $almacen,
        private readonly CasoService $casos,
        private readonly SecuenciaService $secuencias,
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
    ) {}

    /** @return Collection<int, PuntoControl> */
    public function puntosActivos(): Collection
    {
        return PuntoControl::where('activo', true)->orderBy('orden')->orderBy('id')->get();
    }

    /** Personal de JCB que puede figurar como responsable de la inspección. */
    public function responsables(): Collection
    {
        return User::where('activo', true)->internos()->get()
            ->filter(fn (User $u) => $u->puede('recepcion', 'editar') || $u->puede('almacen', 'editar'))
            ->map(fn (User $u) => ['id' => $u->id, 'nombre' => $u->name.' · '.$u->rol->nombre])->values();
    }

    /**
     * @param  array{fecha: string, bultos: int, peso_kg: float, observaciones?: ?string, ubicacion_id: int, responsable_id?: ?int,
     *               unidades?: ?int, variantes?: ?array, puntos?: ?array}  $d
     */
    public function registrar(Orden $o, array $d, User $user): Recepcion
    {
        $lineas = $this->almacen->lineas($o, $d['variantes'] ?? null, isset($d['unidades']) ? (int) $d['unidades'] : null, 'unidades');
        $this->exigirNoSuperaLoPedido($o, $lineas);
        $puntos = $this->resultadosDePuntos($d['puntos'] ?? []);
        $responsable = $this->responsable($d['responsable_id'] ?? null, $user);

        $recibidas = array_sum(array_column($lineas, 'cantidad'));
        $diferencia = $recibidas - (int) $o->cantidad;
        $noConformes = array_values(array_filter($puntos, fn ($p) => ! $p['conforme']));
        $estado = $diferencia !== 0 || $noConformes ? Recepcion::CON_OBSERVACIONES : Recepcion::CONFORME;

        $datos = ['fecha' => $d['fecha'], 'bultos' => $d['bultos'], 'peso_kg' => $d['peso_kg'], 'estado' => $estado,
            'observaciones' => $d['observaciones'] ?? null];
        $inspeccion = null;
        $r = $this->ordenes->registrarRecepcion($o, $datos, $user, function (Recepcion $r) use ($o, $lineas, $puntos, $responsable, $recibidas,
            $diferencia, $estado, $noConformes, $d, $user, &$inspeccion) {
            $inspeccion = Inspeccion::create(['recepcion_id' => $r->id, 'orden_id' => $o->id, 'unidades_esperadas' => $o->cantidad,
                'unidades_recibidas' => $recibidas, 'diferencia' => $diferencia, 'estado' => $estado, 'responsable_id' => $responsable->id]);
            foreach ($puntos as $p) {
                $inspeccion->puntos()->create($p);
            }
            $this->almacen->ingresoDeRecepcion($o, $lineas, (int) $d['ubicacion_id'], "Recepción {$r->lote} · {$estado}", $user);
            $this->bitacora->registrar("Inspección de {$o->codigo} (lote {$r->lote}): {$estado}, recibidas {$recibidas} de {$o->cantidad} u."
                .($noConformes ? ' · No conforme: '.implode(', ', array_column($noConformes, 'nombre')) : ''), 'Recepción', $o);
            if ($estado === Recepcion::CON_OBSERVACIONES) {
                $this->observaciones($o, $r, $inspeccion, $noConformes, $user);
            }
        });

        return $r;
    }

    /** P-53: con observaciones, ajuste sugerido al fabricante (si faltan unidades) y reclamo de JCB. Dentro de la transacción. */
    private function observaciones(Orden $o, Recepcion $r, Inspeccion $i, array $noConformes, User $user): void
    {
        $partes = [];
        if ($i->diferencia < 0) {
            $partes[] = "llegaron {$i->unidades_recibidas} de {$i->unidades_esperadas} u. (faltan ".abs($i->diferencia).')';
        }
        foreach ($noConformes as $p) {
            $partes[] = "{$p['nombre']} no conforme".($p['nota'] ? ": {$p['nota']}" : '');
        }
        $resumen = "Inspección de la recepción {$r->lote}: ".implode('; ', $partes).'.';

        $ajuste = null;
        if ($i->diferencia < 0 && ! $o->estaCancelada() && $o->hito_actual >= 1) {
            $monto = round($i->diferencia * $o->precioSinImpuesto(), 2);
            $ajuste = $o->ajustesFabricante()->create(['codigo' => $this->secuencias->ajuste(), 'monto' => $monto,
                'motivo' => 'Diferencia de cantidad', 'detalle' => mb_substr($resumen, 0, 500), 'origen' => AjusteFabricante::INSPECCION,
                'estado' => AjusteFabricante::SOLICITADO, 'solicitado_por' => $user->id]);
            $this->bitacora->registrar("Propuso el ajuste {$ajuste->codigo} de ".Formato::monto($monto)." al fabricante por la inspección de {$o->codigo}", 'Recepción', $ajuste);
        }
        $caso = $this->casos->abrirPorInspeccion($o, $resumen, $user);
        if ($ajuste) {
            $ajuste->update(['caso_id' => $caso->id]);
        }
        $i->update(['ajuste_fabricante_id' => $ajuste?->id, 'caso_id' => $caso->id]);
        if ($ajuste) {
            $this->notificaciones->aModulo('pagos_fabricante', "{$ajuste->codigo}: ajuste de ".Formato::monto($ajuste->monto)." por la inspección de {$o->codigo} por aprobar", '/pagos-fabricante');
        }
    }

    /** @param list<array{color: ?string, talla: ?string, cantidad: int}> $lineas */
    private function exigirNoSuperaLoPedido(Orden $o, array $lineas): void
    {
        $total = array_sum(array_column($lineas, 'cantidad'));
        if ($total > $o->cantidad) {
            throw ValidationException::withMessages(['unidades' => "No se pueden recibir más de las {$o->cantidad} unidades de la orden."]);
        }
        $pedidas = collect($this->almacen->variantesPedidas($o))->keyBy(fn ($v) => AlmacenService::claveVariante($v['color'], $v['talla']));
        foreach ($lineas as $l) {
            $pedida = $pedidas[AlmacenService::claveVariante($l['color'], $l['talla'])]['cantidad'];
            if ($l['cantidad'] > $pedida) {
                throw ValidationException::withMessages(['unidades' => 'De '.trim(($l['color'] ?? '').' · '.($l['talla'] ?? ''), ' ·')." se pidieron {$pedida} u."]);
            }
        }
    }

    /** Un resultado por cada punto de control activo, con el nombre que tiene hoy. */
    private function resultadosDePuntos(array $enviados): array
    {
        $porId = collect($enviados)->keyBy(fn ($p) => (int) ($p['punto_control_id'] ?? 0));
        $resultados = [];
        foreach ($this->puntosActivos() as $punto) {
            $p = $porId->get($punto->id) ?? throw ValidationException::withMessages(['puntos' => "Indica el resultado de «{$punto->nombre}»."]);
            $conforme = filter_var($p['conforme'] ?? null, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE)
                ?? throw ValidationException::withMessages(['puntos' => "Indica si «{$punto->nombre}» es conforme."]);
            $nota = trim((string) ($p['nota'] ?? '')) ?: null;
            if (! $conforme && ! $nota) {
                throw ValidationException::withMessages(['puntos' => "Describe qué no es conforme en «{$punto->nombre}»."]);
            }
            $resultados[] = ['punto_control_id' => $punto->id, 'nombre' => $punto->nombre, 'conforme' => $conforme, 'nota' => $nota ? mb_substr($nota, 0, 300) : null];
        }

        return $resultados;
    }

    private function responsable(?int $id, User $user): User
    {
        if (! $id || $id === $user->id) {
            return $user;
        }

        return $this->responsables()->firstWhere('id', $id) ? User::find($id)
            : throw ValidationException::withMessages(['responsable_id' => 'Elige un responsable del personal de recepción o almacén.']);
    }
}
