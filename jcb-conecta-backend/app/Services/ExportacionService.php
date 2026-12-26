<?php

namespace App\Services;

use App\Models\Consolidado;
use App\Models\ConsolidadoTramo;
use App\Models\DocumentoExportacion;
use App\Models\Orden;
use App\Models\TramoExportacion;
use App\Models\User;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Response;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Consolidación y exportación (F2-4, P-55, P-56; flujo 3.5).
 *  - Un consolidado agrupa órdenes recibidas en JCB (etapa 5), sin envío propio en tránsito, con el mismo destino y vía.
 *  - El tracking solo avanza. El primer avance es la salida: completa la ficha de envío de cada orden y despacha su saldo
 *    del almacén. El último, «Entregado al comprador», registra la entrega de cada orden (hito 6, P-20).
 *  - Cada avance avisa a los compradores de sus órdenes; ninguno ve las órdenes de otro comprador.
 */
class ExportacionService
{
    public function __construct(
        private readonly SecuenciaService $secuencias,
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
        private readonly AlmacenService $almacen,
        private readonly OrdenService $ordenes,
        private readonly ConfiguracionService $config,
    ) {}

    /** Órdenes que se pueden consolidar: recibidas en JCB, vigentes, sin consolidado y sin envío propio que ya salió. */
    public function disponibles(): Builder
    {
        return Orden::vigentes()->where('hito_actual', 5)->whereDoesntHave('consolidados')
            ->whereDoesntHave('envio', fn ($q) => $q->whereNotNull('fecha_salida'));
    }

    public static function normalizarDestino(?string $ciudad): string
    {
        return Str::lower(Str::ascii(trim((string) $ciudad)));
    }

    public function crear(array $d, User $user): Consolidado
    {
        $tramos = TramoExportacion::deVia($d['via']);
        $c = DB::transaction(function () use ($d, $user, $tramos) {
            $c = Consolidado::create(collect($d)->only('via', 'destino', 'bultos', 'peso_kg', 'volumen_m3', 'transportista', 'guia', 'observaciones')->all()
                + ['codigo' => $this->secuencias->consolidado(), 'estado' => Consolidado::EN_PREPARACION, 'tramos' => $tramos, 'tramo_actual' => 0]);
            $this->asignarOrdenes($c, $d['ordenes'], $user);
            ConsolidadoTramo::create(['consolidado_id' => $c->id, 'indice' => 0, 'nombre' => $tramos[0], 'fecha' => today(),
                'nota' => 'Consolidado creado', 'registrado_por' => $user->id]);
            $this->bitacora->registrar("Creó el consolidado {$c->codigo} ({$c->via} a {$c->destino}) con ".count($d['ordenes']).' orden(es)', 'Exportación', $c);

            return $c;
        });

        return $c->fresh('ordenes');
    }

    /** Datos y órdenes del consolidado. Las órdenes solo cambian mientras está «En preparación». */
    public function actualizar(Consolidado $c, array $d, User $user): Consolidado
    {
        DB::transaction(function () use ($c, $d, $user) {
            $c->update(collect($d)->only('bultos', 'peso_kg', 'volumen_m3', 'transportista', 'guia', 'observaciones')->all());
            if (array_key_exists('ordenes', $d)) {
                if ($c->estado !== Consolidado::EN_PREPARACION) {
                    throw ValidationException::withMessages(['ordenes' => 'El consolidado ya salió: sus órdenes no cambian.']);
                }
                $this->asignarOrdenes($c, $d['ordenes'], $user);
            }
            $this->bitacora->registrar("Actualizó el consolidado {$c->codigo}", 'Exportación', $c);
        });

        return $c->fresh('ordenes');
    }

    public function eliminar(Consolidado $c): void
    {
        if ($motivo = $c->motivoNoBorrable()) {
            throw ValidationException::withMessages(['consolidado' => $motivo]);
        }
        DB::transaction(function () use ($c) {
            $c->ordenes()->detach();
            $c->delete();
            $this->bitacora->registrar("Eliminó el consolidado {$c->codigo}: sus órdenes quedan libres", 'Exportación', $c);
        });
    }

    /**
     * Avanza el tracking hasta el tramo indicado (uno o más). La salida completa las fichas de envío y despacha el almacén;
     * «Entregado al comprador» registra la entrega de cada orden.
     */
    public function avanzar(Consolidado $c, int $indice, string $fecha, ?string $nota, User $user): void
    {
        if ($indice <= $c->tramo_actual || $indice > $c->ultimoTramo()) {
            throw ValidationException::withMessages(['tramo' => 'Elige un tramo posterior al actual: el tracking solo avanza.']);
        }
        $ultima = $c->historial()->max('fecha');
        if ($ultima && $fecha < substr((string) $ultima, 0, 10)) {
            throw ValidationException::withMessages(['fecha' => 'La fecha no puede ser anterior al último tramo registrado.']);
        }
        $c->loadMissing('ordenes');
        if ($c->ordenes->isEmpty()) {
            throw ValidationException::withMessages(['tramo' => 'El consolidado no tiene órdenes.']);
        }
        $sale = $c->tramo_actual === 0;
        if ($sale) {
            $faltan = collect(['bultos' => 'bultos', 'peso_kg' => 'peso', 'transportista' => 'transportista', 'guia' => 'guía'])
                ->filter(fn ($etiqueta, $campo) => blank($c->{$campo}))->values();
            if ($faltan->isNotEmpty()) {
                throw ValidationException::withMessages(['tramo' => 'Para la salida completa en el consolidado: '.$faltan->implode(', ').'.']);
            }
        }
        $entrega = $indice === $c->ultimoTramo();

        DB::transaction(function () use ($c, $indice, $fecha, $nota, $user, $sale, $entrega) {
            Consolidado::whereKey($c->id)->lockForUpdate()->first();
            if ($sale) {
                foreach ($c->ordenes as $o) {
                    // E57: la mercadería no deja el almacén de JCB con saldo pendiente.
                    $o->exigirSaldoPagado('tramo');
                    $this->salidaDeOrden($c, $o, $fecha, $user);
                }
            }
            for ($i = $c->tramo_actual + 1; $i <= $indice; $i++) {
                ConsolidadoTramo::create(['consolidado_id' => $c->id, 'indice' => $i, 'nombre' => $c->tramos[$i], 'fecha' => $fecha,
                    'nota' => $i === $indice ? $nota : null, 'registrado_por' => $user->id]);
            }
            $c->update(['tramo_actual' => $indice, 'estado' => $entrega ? Consolidado::ENTREGADO : Consolidado::EN_TRANSITO]);
            if ($entrega) {
                foreach ($c->ordenes as $o) {
                    $o->envio->update(['fecha_entrega' => $fecha]);
                    $this->ordenes->registrarEntrega($o->fresh(), $user);
                }
            }
            $this->bitacora->registrar("Tracking del consolidado {$c->codigo}: «{$c->tramos[$indice]}» ({$fecha})", 'Exportación', $c);
        });

        foreach ($c->ordenes->groupBy('comprador_id') as $ordenes) {
            $usuarios = $ordenes->first()->comprador->usuarios()->get();
            foreach ($ordenes as $o) {
                $this->notificaciones->enviar($usuarios, 'avance_orden', "{$o->codigo} · exportación: {$c->tramos[$indice]}", '/seguimiento-exportacion');
            }
        }
    }

    /** Salida de una orden con el consolidado: ficha de envío completa y salida a despacho de todo su saldo. */
    private function salidaDeOrden(Consolidado $c, Orden $o, string $fecha, User $user): void
    {
        $o->loadMissing('comprador', 'envio');
        $datos = ['consignatario' => $o->envio?->consignatario ?: $o->comprador->razon_social, 'destino' => $c->destino, 'via' => $c->via,
            'transportista' => $c->transportista, 'guia' => $c->guia, 'fecha_salida' => $fecha,
            'ruta' => $o->envio?->ruta ?: "Consolidado {$c->codigo}"];
        $envio = $o->envio ? tap($o->envio)->update($datos) : $o->envio()->create($datos);
        $o->setRelation('envio', $envio);
        $lineas = collect($this->almacen->saldosPorVariante($o))->filter(fn ($s) => $s > 0)
            ->map(function ($saldo, $clave) {
                [$color, $talla] = explode('|', $clave);

                return ['color' => $color === '' ? null : $color, 'talla' => $talla === '' ? null : $talla, 'cantidad' => $saldo];
            })->values()->all();
        if ($lineas) {
            $this->almacen->salida($o, $lineas, "Salida con el consolidado {$c->codigo}", $user);
        }
    }

    public function subirDocumento(Consolidado $c, string $tipo, UploadedFile $archivo, ?string $numero, ?string $fecha, User $user): DocumentoExportacion
    {
        $ruta = $archivo->storeAs("consolidados/{$c->id}", Str::uuid().'.'.strtolower($archivo->extension()), 'local');
        $doc = DocumentoExportacion::updateOrCreate(['consolidado_id' => $c->id, 'tipo' => $tipo], [
            'numero' => $numero, 'fecha' => $fecha, 'ruta' => $ruta, 'mime' => (string) $archivo->getMimeType(),
            'nombre' => mb_substr($archivo->getClientOriginalName(), 0, 200), 'subido_por' => $user->id,
        ]);
        $this->bitacora->registrar('Cargó «'.Consolidado::DOCUMENTOS[$tipo]."» en el consolidado {$c->codigo}", 'Exportación', $c);

        return $doc;
    }

    /** Packing list consolidado (P-56): bultos y peso de cada orden según su ficha de embalaje, o estimados. */
    public function packingList(Consolidado $c): Response
    {
        $c->loadMissing(['ordenes.comprador', 'ordenes.fabricante', 'ordenes.producto', 'ordenes.envio', 'ordenes.cotizacion.variantes']);
        if ($c->ordenes->isEmpty()) {
            throw ValidationException::withMessages(['documento' => 'El consolidado no tiene órdenes.']);
        }
        $filas = $c->ordenes->map(function (Orden $o) {
            $e = $o->envio;
            $estimado = ! ($e?->bultos && $e?->peso_kg);

            return ['o' => $o, 'variantes' => $this->almacen->variantesPedidas($o), 'estimado' => $estimado,
                'bultos' => $estimado ? (int) ceil($o->cantidad / max(1, (int) $this->config->valor('costeo_unidades_bulto', 60))) : $e->bultos,
                'peso' => $estimado ? round($o->cantidad * (float) $this->config->valor('costeo_kg_prenda', 0.28), 2) : (float) $e->peso_kg];
        });
        $this->bitacora->registrar("Descargó el packing list del consolidado {$c->codigo}", 'Exportación', $c);

        return Pdf::setOption(['isFontSubsettingEnabled' => true])->loadView('pdf.packing_consolidado', [
            'c' => $c, 'filas' => $filas, 'titulo' => 'Packing list consolidado', 'subtitulo' => "Consolidado {$c->codigo} · {$c->via} a {$c->destino}",
            'jcb' => config('jcb.empresa'), 'emitido' => now(),
        ])->setPaper('a4')->download("Packing list {$c->codigo}.pdf");
    }

    /**
     * Seguimiento de exportación del comprador: sus órdenes despachadas o recibidas en JCB, con el tracking de su consolidado.
     * Nunca muestra órdenes ni datos de otros compradores del mismo consolidado (P-55).
     */
    public function seguimiento(User $user): Collection
    {
        if (! $user->comprador_id) {
            return collect();
        }

        return Orden::where('comprador_id', $user->comprador_id)->vigentes()->where('hito_actual', '>=', 4)
            ->with(['producto:id,nombre', 'envio', 'consolidados.historial'])->latest('id')->get()
            ->map(function (Orden $o) {
                $c = $o->consolidado();
                $fechas = $c?->historial->keyBy('indice');

                $e = $o->envio;
                // Sin consolidado: la orden puede haber viajado con su propio envío (antes de F2-4 o enviada sola).
                $propio = ! $c && $e?->fecha_salida ? ['via' => $e->via, 'transportista' => $e->transportista, 'guia' => $e->guia,
                    'salida' => $e->fecha_salida->toDateString(), 'entrega' => $e->fecha_entrega?->toDateString()] : null;
                $estado = $c?->estado ?? match (true) {
                    $o->hito_actual === 6 => Consolidado::ENTREGADO,
                    $propio !== null => Consolidado::EN_TRANSITO,
                    default => 'Por consolidar',
                };

                return [
                    'id' => $o->id, 'codigo' => $o->codigo, 'producto' => $o->producto->nombre, 'producto_id' => $o->producto_id, 'cantidad' => $o->cantidad, 'etapa' => $o->etapa(),
                    'bultos' => $e?->bultos, 'estado' => $estado, 'envio_propio' => $propio,
                    'consolidado' => $c ? [
                        'codigo' => $c->codigo, 'via' => $c->via, 'destino' => $c->destino, 'estado' => $c->estado, 'tramo_actual' => $c->tramo_actual,
                        'tramos' => collect($c->tramos)->map(fn ($nombre, $i) => ['nombre' => $nombre, 'fecha' => $fechas->get($i)?->fecha?->toDateString(),
                            'nota' => $fechas->get($i)?->nota])->values(),
                    ] : null,
                ];
            });
    }

    /** @param list<int> $ids */
    private function asignarOrdenes(Consolidado $c, array $ids, User $user): void
    {
        $ids = array_values(array_unique(array_map('intval', $ids)));
        if (! $ids) {
            throw ValidationException::withMessages(['ordenes' => 'Selecciona al menos una orden.']);
        }
        $actuales = $c->ordenes()->pluck('ordenes.id')->all();
        $nuevas = array_diff($ids, $actuales);
        $validas = $this->disponibles()->with('comprador:id,ciudad')->whereIn('id', $nuevas)->get()->keyBy('id');
        $destino = self::normalizarDestino($c->destino);
        foreach ($nuevas as $id) {
            $o = $validas->get($id) ?? throw ValidationException::withMessages(['ordenes' => 'Una de las órdenes ya no está disponible: debe estar recibida en JCB y sin otro consolidado ni envío propio.']);
            if (self::normalizarDestino($o->comprador->ciudad) !== $destino) {
                throw ValidationException::withMessages(['ordenes' => "{$o->codigo} va a {$o->comprador->ciudad}, no a {$c->destino}: un consolidado lleva un solo destino."]);
            }
            if ($o->envio?->via && $o->envio->via !== $c->via) {
                throw ValidationException::withMessages(['ordenes' => "{$o->codigo} tiene la vía {$o->envio->via} en su ficha de envío: el consolidado es {$c->via}."]);
            }
        }
        $c->ordenes()->sync($ids);
    }
}
