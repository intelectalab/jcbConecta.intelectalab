<?php

namespace App\Services;

use App\Models\AlmacenMovimiento;
use App\Models\Orden;
use App\Models\Ubicacion;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/**
 * Almacén y Kardex (Fase 1 + F2-3, P-54).
 *  - Ingresos: el primero lo crea la recepción (P-18); los adicionales, desde Almacén. Por variante (color y talla).
 *  - Salidas a despacho: exigen la ficha de envío (P-20) y no superan el saldo de la variante.
 *  - Lote = la recepción de la orden (una por orden). Pedido = la orden.
 *  - Ajustes y reversos: se piden con motivo y los aprueba otra persona con nivel «Aprobar» en Almacén (P-47).
 *  - El saldo nunca queda negativo y ningún movimiento se borra.
 */
class AlmacenService
{
    private const MODULO = 'almacen';

    public function __construct(
        private readonly SecuenciaService $secuencias,
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
    ) {}

    /**
     * Variantes pedidas en la orden (las de la cotización). Sin tallas ni colores, una sola línea con toda la cantidad.
     *
     * @return list<array{color: ?string, talla: ?string, cantidad: int}>
     */
    public function variantesPedidas(Orden $o): array
    {
        $v = $o->cotizacion?->variantes ?? collect();
        if ($v->isEmpty()) {
            return [['color' => null, 'talla' => null, 'cantidad' => (int) $o->cantidad]];
        }

        return $v->map(fn ($x) => ['color' => $x->color, 'talla' => $x->talla, 'cantidad' => (int) $x->cantidad])->values()->all();
    }

    public static function claveVariante(?string $color, ?string $talla): string
    {
        return ($color ?? '').'|'.($talla ?? '');
    }

    /**
     * Normaliza las líneas por variante que llegan de la pantalla. Con una sola variante pedida basta la cantidad total.
     *
     * @param  list<array{color?: ?string, talla?: ?string, cantidad: int}>|null  $lineas
     * @return list<array{color: ?string, talla: ?string, cantidad: int}>
     */
    public function lineas(Orden $o, ?array $lineas, ?int $total, string $campo): array
    {
        $pedidas = collect($this->variantesPedidas($o))->keyBy(fn ($v) => self::claveVariante($v['color'], $v['talla']));
        if (! $lineas) {
            if ($pedidas->count() > 1 || ! $total) {
                throw ValidationException::withMessages([$campo => 'Indica las unidades de cada variante (talla y color).']);
            }
            $v = $pedidas->first();

            return [['color' => $v['color'], 'talla' => $v['talla'], 'cantidad' => $total]];
        }
        $resultado = [];
        foreach ($lineas as $l) {
            $clave = self::claveVariante($l['color'] ?? null, $l['talla'] ?? null);
            if (! $pedidas->has($clave)) {
                throw ValidationException::withMessages([$campo => 'La variante '.trim(($l['color'] ?? '').' · '.($l['talla'] ?? ''), ' ·').' no está en la orden.']);
            }
            if ((int) $l['cantidad'] > 0) {
                $resultado[$clave] = ['color' => $pedidas[$clave]['color'], 'talla' => $pedidas[$clave]['talla'],
                    'cantidad' => ($resultado[$clave]['cantidad'] ?? 0) + (int) $l['cantidad']];
            }
        }
        if (! $resultado) {
            throw ValidationException::withMessages([$campo => 'Indica al menos una unidad.']);
        }

        return array_values($resultado);
    }

    /**
     * Ingreso con la recepción (P-18). Debe llamarse dentro de una transacción.
     *
     * @param  list<array{color: ?string, talla: ?string, cantidad: int}>  $lineas
     */
    public function ingresoDeRecepcion(Orden $o, array $lineas, int $ubicacionId, ?string $detalle, User $user): void
    {
        $ubicacion = $this->ubicacionDeAlmacen($ubicacionId);
        foreach ($lineas as $l) {
            $this->crear($o, AlmacenMovimiento::INGRESO, $l, 1, $ubicacion, $detalle ?: 'Ingreso a almacén', $user);
        }
    }

    /**
     * Ingreso adicional desde la pantalla Almacén: solo para órdenes con recepción y sin superar lo pedido de cada variante (E32).
     *
     * @param  list<array{color: ?string, talla: ?string, cantidad: int}>  $lineas
     * @return Collection<int, AlmacenMovimiento>
     */
    public function ingresoAdicional(Orden $o, array $lineas, int $ubicacionId, ?string $detalle, User $user): Collection
    {
        if (! $o->recepcion) {
            throw ValidationException::withMessages(['orden_id' => 'Primero registra la recepción de la orden en «Recepción e inspección».']);
        }
        if ($o->hito_actual === 6) {
            throw ValidationException::withMessages(['orden_id' => 'La orden ya fue entregada al comprador.']);
        }

        return DB::transaction(function () use ($o, $lineas, $ubicacionId, $detalle, $user) {
            $ubicacion = $this->ubicacionDeAlmacen($ubicacionId);
            Orden::whereKey($o->id)->lockForUpdate()->first();
            $o->unsetRelation('movimientos');
            $ingresado = (int) $o->movimientos()->where('tipo', AlmacenMovimiento::INGRESO)->sum('cantidad');
            $total = array_sum(array_column($lineas, 'cantidad'));
            if ($ingresado + $total > $o->cantidad) {
                $disponible = max(0, $o->cantidad - $ingresado);
                throw ValidationException::withMessages(['cantidad' => "La orden es de {$o->cantidad} u. y ya ingresaron {$ingresado} u.: puedes ingresar hasta {$disponible} u."]);
            }
            $pedidas = collect($this->variantesPedidas($o))->keyBy(fn ($v) => self::claveVariante($v['color'], $v['talla']));
            foreach ($lineas as $l) {
                $clave = self::claveVariante($l['color'], $l['talla']);
                $ya = (int) $o->movimientos()->where('tipo', AlmacenMovimiento::INGRESO)->deVariante($l['color'], $l['talla'])->sum('cantidad');
                if ($pedidas->count() > 1 && $ya + $l['cantidad'] > $pedidas[$clave]['cantidad']) {
                    throw ValidationException::withMessages(['cantidad' => 'De '.$this->nombreVariante($l)." se pidieron {$pedidas[$clave]['cantidad']} u. y ya ingresaron {$ya} u."]);
                }
            }

            return collect($lineas)->map(fn ($l) => $this->crear($o, AlmacenMovimiento::INGRESO, $l, 1, $ubicacion, $detalle ?: 'Ingreso a almacén', $user));
        });
    }

    /**
     * Salida a despacho: exige ficha de envío y no supera el saldo de cada variante.
     *
     * @param  list<array{color: ?string, talla: ?string, cantidad: int}>  $lineas
     * @return Collection<int, AlmacenMovimiento>
     */
    public function salida(Orden $o, array $lineas, ?string $detalle, User $user): Collection
    {
        if (! $o->envio) {
            throw ValidationException::withMessages(['cantidad' => 'Registra primero la ficha de envío en «Embalaje y envío».']);
        }

        return DB::transaction(function () use ($o, $lineas, $detalle, $user) {
            Orden::whereKey($o->id)->lockForUpdate()->first();
            $o->unsetRelation('movimientos');
            $saldos = $this->saldosPorVariante($o);
            $total = array_sum(array_column($lineas, 'cantidad'));
            if ($total > array_sum($saldos)) {
                throw ValidationException::withMessages(['cantidad' => 'La salida supera el saldo disponible ('.array_sum($saldos).' u.).']);
            }
            foreach ($lineas as $l) {
                $saldo = $saldos[self::claveVariante($l['color'], $l['talla'])] ?? 0;
                if ($l['cantidad'] > $saldo) {
                    throw ValidationException::withMessages(['cantidad' => 'La salida de '.$this->nombreVariante($l)." supera su saldo ({$saldo} u.)."]);
                }
            }

            return collect($lineas)->map(fn ($l) => $this->crear($o, AlmacenMovimiento::SALIDA, $l, -1, Ubicacion::despacho(), $detalle ?: 'Salida a despacho', $user));
        });
    }

    /** Ajuste de inventario (+ entra, − sale) con motivo. Queda «Por aprobar» hasta que lo apruebe otra persona. */
    public function solicitarAjuste(Orden $o, ?string $color, ?string $talla, int $cantidad, string $motivo, User $user): AlmacenMovimiento
    {
        $this->exigirNivel($user, 'editar');
        if (! $o->recepcion) {
            throw ValidationException::withMessages(['cantidad' => 'La orden aún no tiene recepción: no hay mercadería que ajustar.']);
        }
        if ($cantidad === 0) {
            throw ValidationException::withMessages(['cantidad' => 'Indica una cantidad distinta de cero: positiva si entra, negativa si sale.']);
        }
        $l = $this->lineas($o, [['color' => $color, 'talla' => $talla, 'cantidad' => 1]], null, 'cantidad')[0];
        $l['cantidad'] = abs($cantidad);
        if ($cantidad < 0) {
            $saldo = $this->saldosPorVariante($o)[self::claveVariante($l['color'], $l['talla'])] ?? 0;
            if (abs($cantidad) > $saldo) {
                throw ValidationException::withMessages(['cantidad' => 'El ajuste deja el saldo de '.$this->nombreVariante($l)." por debajo de cero (saldo {$saldo} u.)."]);
            }
        }
        $m = $this->crear($o, AlmacenMovimiento::AJUSTE, $l, $cantidad > 0 ? 1 : -1, $this->ubicacionDeLaOrden($o), 'Ajuste de inventario', $user,
            AlmacenMovimiento::POR_APROBAR, $motivo);
        $this->avisarPorAprobar($m, $o);

        return $m;
    }

    /** Reverso de un movimiento aplicado: crea el movimiento inverso, que espera la aprobación. */
    public function solicitarReverso(AlmacenMovimiento $original, string $motivo, User $user): AlmacenMovimiento
    {
        $this->exigirNivel($user, 'editar');
        if ($original->tipo === AlmacenMovimiento::REVERSO) {
            throw ValidationException::withMessages(['motivo' => 'Un reverso no se revierte: registra un ajuste.']);
        }
        if ($original->estado !== AlmacenMovimiento::APLICADO) {
            throw ValidationException::withMessages(['motivo' => 'Solo se revierte un movimiento aplicado.']);
        }
        if (AlmacenMovimiento::where('revierte_id', $original->id)->where('estado', '!=', AlmacenMovimiento::RECHAZADO)->exists()) {
            throw ValidationException::withMessages(['motivo' => "{$original->codigo} ya tiene un reverso registrado o por aprobar."]);
        }
        $o = $original->orden;
        $l = ['color' => $original->color, 'talla' => $original->talla, 'cantidad' => $original->cantidad];
        $m = $this->crear($o, AlmacenMovimiento::REVERSO, $l, -$original->signo, $original->ubicacion, "Reverso de {$original->codigo}", $user,
            AlmacenMovimiento::POR_APROBAR, $motivo, $original->id);
        $this->avisarPorAprobar($m, $o);

        return $m;
    }

    public function aprobar(AlmacenMovimiento $m, User $user): void
    {
        $this->exigirDecidible($m, $user);
        DB::transaction(function () use ($m, $user) {
            $o = Orden::whereKey($m->orden_id)->lockForUpdate()->first();
            $saldo = $this->saldosPorVariante($o)[self::claveVariante($m->color, $m->talla)] ?? 0;
            if ($saldo + $m->signo * $m->cantidad < 0) {
                throw ValidationException::withMessages(['movimiento' => "Aplicarlo deja el saldo de {$m->variante()} por debajo de cero (saldo {$saldo} u.)."]);
            }
            $m->update(['estado' => AlmacenMovimiento::APLICADO, 'decidido_por' => $user->id, 'decidido_at' => now(), 'fecha' => today()]);
            $this->bitacora->registrar("Aprobó {$m->tipo} {$m->codigo} · {$o->codigo} · ".($m->signo > 0 ? '+' : '−')."{$m->cantidad} u.", 'Almacén', $o);
        });
        $this->avisarSolicitante($m, "{$m->codigo} aprobado: ".mb_strtolower($m->tipo).' aplicado en el Kardex.');
    }

    public function rechazar(AlmacenMovimiento $m, string $motivo, User $user): void
    {
        $this->exigirDecidible($m, $user);
        $m->update(['estado' => AlmacenMovimiento::RECHAZADO, 'decidido_por' => $user->id, 'decidido_at' => now(), 'motivo_rechazo' => $motivo]);
        $this->bitacora->registrar("Rechazó {$m->tipo} {$m->codigo} ({$motivo})", 'Almacén', $m->orden);
        $this->avisarSolicitante($m, "{$m->codigo} rechazado: {$motivo}");
    }

    /** @return array<string, int> saldo aplicado por clave de variante */
    public function saldosPorVariante(Orden $o): array
    {
        $movs = $o->relationLoaded('movimientos') ? $o->movimientos : $o->movimientos()->get();

        return $movs->groupBy(fn ($m) => self::claveVariante($m->color, $m->talla))->map(fn ($g) => (int) $g->sum(fn ($m) => $m->efecto()))->all();
    }

    /** Última ubicación de ingreso de la orden. */
    public function ubicacionActual(Orden $o): ?string
    {
        return $o->movimientos->where('tipo', AlmacenMovimiento::INGRESO)->last()?->ubicacion?->codigo;
    }

    /**
     * Kardex por orden y variante (P-54): movimientos con saldo acumulado. Valor solo para la mercadería de JCB
     * (modalidad B desde «Propiedad de JCB»), a precio de compra al fabricante.
     *
     * @param  Collection<int, Orden>  $ordenes  con movimientos, recepción, producto y orden de compra nacional cargados
     */
    public function kardex(Collection $ordenes, User $user): array
    {
        $puedeAprobar = $user->puede(self::MODULO, 'aprobar');
        $filas = [];
        foreach ($ordenes as $o) {
            $propiedadJcb = $o->modalidad === 'B' && $o->ordenCompraNacional?->propiedad_at !== null;
            foreach ($o->movimientos->groupBy(fn ($m) => self::claveVariante($m->color, $m->talla)) as $grupo) {
                $saldo = 0;
                $movs = $grupo->map(function (AlmacenMovimiento $m) use (&$saldo, $grupo, $user, $puedeAprobar) {
                    $saldo += $m->efecto();
                    $reverso = $grupo->first(fn ($x) => $x->revierte_id === $m->id && $x->estado !== AlmacenMovimiento::RECHAZADO);

                    return [
                        'id' => $m->id, 'codigo' => $m->codigo, 'fecha' => $m->fecha->toDateString(), 'tipo' => $m->tipo, 'estado' => $m->estado,
                        'cantidad' => $m->signo * $m->cantidad, 'saldo' => $saldo, 'detalle' => $m->detalle, 'motivo' => $m->motivo,
                        'ubicacion' => $m->ubicacion?->codigo, 'registrado_por' => $m->registrador?->name, 'decidido_por' => $m->decisor?->name,
                        'decidido_at' => $m->decidido_at?->toIso8601String(), 'motivo_rechazo' => $m->motivo_rechazo,
                        'revierte' => $m->revierte?->codigo,
                        'revertido_por' => $reverso?->codigo, 'reverso_estado' => $reverso?->estado,
                        'puede_revertir' => $m->estado === AlmacenMovimiento::APLICADO && $m->tipo !== AlmacenMovimiento::REVERSO && ! $reverso,
                        'propio' => $m->registrado_por === $user->id,
                        'puedo_decidir' => $m->estado === AlmacenMovimiento::POR_APROBAR && $puedeAprobar && $m->registrado_por !== $user->id,
                    ];
                })->values();
                $primero = $grupo->first();
                $filas[] = [
                    'clave' => "{$o->id}|".self::claveVariante($primero->color, $primero->talla),
                    'orden_id' => $o->id, 'orden' => $o->codigo, 'modalidad' => $o->modalidad, 'producto' => $o->producto->nombre, 'producto_id' => $o->producto_id,
                    'color' => $primero->color, 'talla' => $primero->talla, 'variante' => $primero->variante(),
                    'lote' => $o->recepcion?->lote, 'fabricante' => $o->fabricante->razon_social, 'fabricante_id' => $o->fabricante_id,
                    'ingresos' => (int) $grupo->where('estado', AlmacenMovimiento::APLICADO)->where('tipo', AlmacenMovimiento::INGRESO)->sum('cantidad'),
                    'salidas' => (int) $grupo->where('estado', AlmacenMovimiento::APLICADO)->where('tipo', AlmacenMovimiento::SALIDA)->sum('cantidad'),
                    'saldo' => $saldo,
                    'por_aprobar' => $grupo->where('estado', AlmacenMovimiento::POR_APROBAR)->count(),
                    'valor' => $propiedadJcb ? round($saldo * $o->precioSinImpuesto(), 2) : null,
                    'movimientos' => $movs,
                ];
            }
        }

        return $filas;
    }

    private function crear(Orden $o, string $tipo, array $l, int $signo, Ubicacion $u, string $detalle, User $user,
        string $estado = AlmacenMovimiento::APLICADO, ?string $motivo = null, ?int $revierteId = null): AlmacenMovimiento
    {
        if ($l['cantidad'] < 1) {
            throw ValidationException::withMessages(['cantidad' => 'Indica una cantidad válida.']);
        }
        $m = $o->movimientos()->create([
            'codigo' => 'MV-'.str_pad((string) $this->secuencias->siguiente('MV'), 4, '0', STR_PAD_LEFT),
            'tipo' => $tipo, 'color' => $l['color'], 'talla' => $l['talla'], 'recepcion_id' => $o->recepcion?->id,
            'cantidad' => $l['cantidad'], 'signo' => $signo, 'estado' => $estado, 'ubicacion_id' => $u->id, 'detalle' => mb_substr($detalle, 0, 255),
            'motivo' => $motivo, 'revierte_id' => $revierteId, 'fecha' => today(), 'registrado_por' => $user->id,
        ]);
        $o->unsetRelation('movimientos');
        $accion = $estado === AlmacenMovimiento::POR_APROBAR ? "Pidió {$tipo}" : $tipo;
        $this->bitacora->registrar("{$accion} en almacén · {$o->codigo} · ".$this->nombreVariante($l).' · '.($signo > 0 ? '+' : '−')."{$l['cantidad']} u. ({$m->codigo})", 'Almacén', $o);

        return $m;
    }

    private function ubicacionDeAlmacen(int $id): Ubicacion
    {
        return Ubicacion::where('activa', true)->where('es_despacho', false)->find($id)
            ?? throw ValidationException::withMessages(['ubicacion_id' => 'Elige una ubicación del almacén.']);
    }

    /** Ubicación de un ajuste: la del último ingreso de la orden o la primera del almacén. */
    private function ubicacionDeLaOrden(Orden $o): Ubicacion
    {
        return $o->movimientos()->where('tipo', AlmacenMovimiento::INGRESO)->latest('id')->first()?->ubicacion
            ?? Ubicacion::where('activa', true)->where('es_despacho', false)->orderBy('orden')->firstOrFail();
    }

    private function nombreVariante(array $l): string
    {
        return ($l['color'] ?? null) || ($l['talla'] ?? null) ? trim(($l['color'] ?? '').' · '.($l['talla'] ?? ''), ' ·') : AlmacenMovimiento::SIN_VARIANTE;
    }

    private function exigirNivel(User $user, string $nivel): void
    {
        if ($user->empresa() !== null || ! $user->puede(self::MODULO, $nivel)) {
            throw new AccessDeniedHttpException($nivel === 'aprobar' ? 'Esta acción requiere el nivel «Aprobar» en Almacén.' : 'No tienes permiso para registrar movimientos de almacén.');
        }
    }

    /** P-47: lo decide alguien con «Aprobar» en Almacén que no lo pidió, y solo mientras espera. */
    private function exigirDecidible(AlmacenMovimiento $m, User $user): void
    {
        $this->exigirNivel($user, 'aprobar');
        if ($m->estado !== AlmacenMovimiento::POR_APROBAR) {
            throw ValidationException::withMessages(['movimiento' => "Ya se decidió: está «{$m->estado}»."]);
        }
        if ($m->registrado_por === $user->id) {
            throw ValidationException::withMessages(['movimiento' => 'No puedes aprobar ni rechazar lo que tú pediste.']);
        }
    }

    private function avisarPorAprobar(AlmacenMovimiento $m, Orden $o): void
    {
        $this->notificaciones->aModulo(self::MODULO, "{$m->codigo}: ".mb_strtolower($m->tipo)." de {$m->cantidad} u. en {$o->codigo} por aprobar", '/almacen');
    }

    private function avisarSolicitante(AlmacenMovimiento $m, string $texto): void
    {
        if ($m->registrador) {
            $this->notificaciones->enviar(collect([$m->registrador]), null, $texto, '/almacen');
        }
    }
}
