<?php

namespace App\Services;

use App\Models\Cobro;
use App\Models\ContratacionPublicidad;
use App\Models\EspacioPublicidad;
use App\Models\Fabricante;
use App\Models\Producto;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Publicidad y posicionamiento interno (F2-5, P-48, D-11 a D-13).
 * El fabricante contrata un espacio por 7, 15 o 30 días y paga por transferencia; JCB aprueba y el espacio vence solo.
 */
class PublicidadService
{
    public const DIAS_ADELANTE = 60;

    public function __construct(
        private readonly SecuenciaService $secuencias,
        private readonly CobroService $cobros,
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
        private readonly MediaService $media,
    ) {}

    public function actualizarEspacio(EspacioPublicidad $e, array $datos, User $actor): void
    {
        $e->update($datos + ['updated_by' => $actor->id]);
        $this->bitacora->registrar("Actualizó el espacio de publicidad «{$e->nombre}»", 'Publicidad', $e);
    }

    /** Montos de la contratación (para mostrarlos antes de pagar). */
    public function calcular(EspacioPublicidad $e, int $dias, string $moneda): array
    {
        return $this->cobros->calcular((float) $e->precio_dia * $dias, null, $moneda);
    }

    /** Cupos ocupados en el espacio (y la categoría) entre dos fechas: contrataciones aprobadas que se cruzan. */
    public function ocupados(EspacioPublicidad $e, ?int $categoriaId, Carbon $desde, Carbon $hasta, ?int $excluir = null): int
    {
        return $e->contrataciones()->whereIn('estado', ContratacionPublicidad::OCUPAN)
            ->when($e->ubicacion === EspacioPublicidad::CATEGORIA, fn ($q) => $q->where('categoria_id', $categoriaId))
            ->whereDate('desde', '<=', $hasta)->whereDate('hasta', '>=', $desde)
            ->when($excluir, fn ($q) => $q->where('id', '!=', $excluir))->count();
    }

    /** El fabricante pide el espacio y registra el pago (D-12). */
    public function solicitar(Fabricante $f, array $d, UploadedFile $comprobante, User $user): ContratacionPublicidad
    {
        $e = EspacioPublicidad::findOrFail($d['espacio_id']);
        $dias = (int) $d['dias'];
        $desde = Carbon::parse($d['desde'])->startOfDay();
        $hasta = $desde->copy()->addDays($dias - 1);
        $categoriaId = $e->ubicacion === EspacioPublicidad::CATEGORIA ? (int) ($d['categoria_id'] ?? 0) : null;
        $this->validarSolicitud($f, $e, $categoriaId, $dias, $desde, $hasta);

        $montos = $this->calcular($e, $dias, $d['moneda']);
        $c = DB::transaction(function () use ($f, $d, $e, $dias, $desde, $hasta, $categoriaId, $montos, $comprobante, $user) {
            $cobro = $this->cobros->crear($f, ['concepto' => Cobro::PUBLICIDAD, 'precio' => $montos['precio'], 'descuento' => 0,
                'monto' => $montos['monto'], 'moneda' => $montos['moneda'], 'tipo_cambio' => $montos['tipo_cambio'],
                'monto_moneda' => $montos['monto_moneda']], $d, $comprobante, $user);

            return ContratacionPublicidad::create([
                'codigo' => $this->secuencias->publicidad(), 'espacio_id' => $e->id, 'fabricante_id' => $f->id, 'categoria_id' => $categoriaId,
                'desde' => $desde, 'hasta' => $hasta, 'dias' => $dias, 'precio_dia' => $e->precio_dia, 'cobro_id' => $cobro->id,
                'estado' => ContratacionPublicidad::SOLICITADO, 'solicitado_por' => $user->id,
            ]);
        });
        $this->bitacora->registrar("Solicitó «{$e->nombre}» por {$dias} días desde el ".$desde->format('d/m/Y')." ({$c->codigo})", 'Publicidad', $c);
        $this->notificaciones->aModulo('publicidad', "«{$f->razon_social}» solicitó «{$e->nombre}»: {$c->codigo} por aprobar", '/publicidad');

        return $c;
    }

    /** JCB aprueba: verifica el pago y el cupo. Si la fecha de inicio ya pasó, empieza hoy con los mismos días. */
    public function aprobar(ContratacionPublicidad $c, User $actor): void
    {
        $this->asegurarSolicitado($c);
        DB::transaction(function () use ($c, $actor) {
            if ($c->desde->lt(today())) {
                $c->desde = today();
                $c->hasta = today()->addDays($c->dias - 1);
            }
            $e = $c->espacio;
            if ($this->ocupados($e, $c->categoria_id, $c->desde, $c->hasta, $c->id) >= $e->cupos) {
                throw ValidationException::withMessages(['contratacion' => "«{$e->nombre}» no tiene cupo en esas fechas. Recházala o espera a que se libere."]);
            }
            $c->fill(['estado' => $c->desde->lte(today()) ? ContratacionPublicidad::ACTIVO : ContratacionPublicidad::APROBADO,
                'resuelto_por' => $actor->id, 'resuelto_at' => now()])->save();
            if ($c->cobro && $c->cobro->estado === Cobro::PENDIENTE) {
                $this->cobros->resolver($c->cobro, Cobro::APROBADO, null, $actor, ['vigente_desde' => $c->desde, 'vigente_hasta' => $c->hasta]);
            }
        });
        $this->bitacora->registrar("Aprobó la publicidad {$c->codigo} de «{$c->fabricante->razon_social}»", 'Publicidad', $c);
        $this->notificaciones->enviar($c->fabricante->usuarios()->get(), 'membresia',
            "Tu publicidad {$c->codigo} («{$c->espacio->nombre}») fue aprobada: del ".$c->desde->format('d/m/Y').' al '.$c->hasta->format('d/m/Y').'.', '/mi-publicidad');
    }

    public function rechazar(ContratacionPublicidad $c, string $nota, User $actor): void
    {
        $this->asegurarSolicitado($c);
        DB::transaction(function () use ($c, $nota, $actor) {
            $c->update(['estado' => ContratacionPublicidad::RECHAZADO, 'nota' => $nota, 'resuelto_por' => $actor->id, 'resuelto_at' => now()]);
            if ($c->cobro && $c->cobro->estado === Cobro::PENDIENTE) {
                $this->cobros->resolver($c->cobro, Cobro::RECHAZADO, $nota, $actor);
            }
        });
        $this->bitacora->registrar("Rechazó la publicidad {$c->codigo} de «{$c->fabricante->razon_social}»", 'Publicidad', $c);
        $this->notificaciones->enviar($c->fabricante->usuarios()->get(), 'membresia', "Tu publicidad {$c->codigo} no fue aprobada. {$nota}", '/mi-publicidad');
    }

    /** El fabricante la cancela mientras está Solicitada; el cobro queda anulado. */
    public function cancelar(ContratacionPublicidad $c, User $user): void
    {
        $this->asegurarSolicitado($c);
        DB::transaction(function () use ($c, $user) {
            $c->update(['estado' => ContratacionPublicidad::CANCELADO, 'resuelto_por' => $user->id, 'resuelto_at' => now()]);
            if ($c->cobro && $c->cobro->estado === Cobro::PENDIENTE) {
                $this->cobros->resolver($c->cobro, Cobro::ANULADO, 'Anulado por la empresa', $user);
            }
        });
        $this->bitacora->registrar("Canceló la publicidad {$c->codigo}", 'Publicidad', $c);
    }

    /** JCB fija el orden de exposición; nulo = rota (D-13). */
    public function ordenar(ContratacionPublicidad $c, ?int $orden): void
    {
        $c->update(['orden' => $orden]);
        $this->bitacora->registrar("Orden de exposición de {$c->codigo}: ".($orden ?? 'rotativo'), 'Publicidad', $c);
    }

    /** Tarea diaria: guarda el estado según las fechas y avisa al fabricante cuando empieza y cuando vence. */
    public function vencer(): array
    {
        $activadas = 0;
        $vencidas = 0;
        ContratacionPublicidad::whereIn('estado', ContratacionPublicidad::OCUPAN)->with(['fabricante', 'espacio'])->get()
            ->each(function (ContratacionPublicidad $c) use (&$activadas, &$vencidas) {
                $nuevo = $c->estadoVigente();
                if ($nuevo === $c->estado) {
                    return;
                }
                $c->update(['estado' => $nuevo]);
                $texto = $nuevo === ContratacionPublicidad::VENCIDO
                    ? "Tu publicidad {$c->codigo} («{$c->espacio->nombre}») terminó. Puedes contratarla otra vez en Mi publicidad."
                    : "Tu publicidad {$c->codigo} («{$c->espacio->nombre}») ya se muestra a los compradores.";
                $this->notificaciones->enviar($c->fabricante->usuarios()->get(), 'membresia', $texto, '/mi-publicidad');
                $nuevo === ContratacionPublicidad::VENCIDO ? $vencidas++ : $activadas++;
            });

        return ['activadas' => $activadas, 'vencidas' => $vencidas];
    }

    /**
     * Marcas con publicidad vigente en un espacio, en el orden de exposición (D-13):
     * primero las que tienen orden fijado por JCB; las demás rotan al azar en cada carga.
     */
    public function vigentes(string $ubicacion, ?int $categoriaId = null): Collection
    {
        $e = EspacioPublicidad::where('ubicacion', $ubicacion)->where('activo', true)->first();
        if (! $e) {
            return collect();
        }
        $todas = $e->contrataciones()->vigentes()
            ->when($ubicacion === EspacioPublicidad::CATEGORIA, fn ($q) => $q->where('categoria_id', $categoriaId))
            ->whereHas('fabricante', fn ($q) => $q->where('estado', Fabricante::APROBADO))
            ->with('fabricante')->get();
        $fijas = $todas->whereNotNull('orden')->sortBy('orden');

        return $fijas->concat($todas->whereNull('orden')->shuffle())->unique('fabricante_id')->take($e->cupos)->values();
    }

    /** Tarjeta de marca para el banner del catálogo: nombre, rubro, ciudad y la foto de un producto publicado. */
    public function marca(ContratacionPublicidad $c): array
    {
        $f = $c->fabricante;
        $producto = Producto::visibles()->where('fabricante_id', $f->id)
            ->when($c->categoria_id, fn ($q, $id) => $q->where('categoria_id', $id))->whereHas('imagenes')->with('imagenes')->latest('id')->first();
        $img = $producto?->imagenes->first();

        return ['id' => $f->id, 'razon_social' => $f->razon_social, 'rubro' => $f->rubro, 'ciudad' => $f->ciudad,
            'imagen' => $img ? $this->media->urlImagen($img) : null, 'productos' => Producto::visibles()->where('fabricante_id', $f->id)->count()];
    }

    /** Publicidad del catálogo del comprador: banner (hasta 3 marcas) y la marca destacada de la categoría filtrada. */
    public function catalogo(?int $categoriaId): array
    {
        $destacada = $categoriaId ? $this->vigentes(EspacioPublicidad::CATEGORIA, $categoriaId)->first() : null;

        return [
            'banner' => $this->vigentes(EspacioPublicidad::BANNER)->map(fn ($c) => $this->marca($c))->values(),
            'categoria' => $destacada ? $this->marca($destacada) : null,
        ];
    }

    /** Fabricantes con «Primeros resultados de búsqueda» vigentes, en su orden. */
    public function fabricantesBusqueda(): array
    {
        return $this->vigentes(EspacioPublicidad::BUSQUEDA)->pluck('fabricante_id')->all();
    }

    /** Datos de la contratación para las pantallas. */
    public function presentar(ContratacionPublicidad $c, bool $conCobro = true): array
    {
        return [
            'id' => $c->id, 'codigo' => $c->codigo, 'espacio' => $c->espacio->nombre, 'ubicacion' => $c->espacio->ubicacion,
            'fabricante' => $c->fabricante?->razon_social, 'fabricante_id' => $c->fabricante_id, 'categoria' => $c->categoria?->nombre,
            'desde' => $c->desde->toDateString(), 'hasta' => $c->hasta->toDateString(), 'dias' => $c->dias, 'precio_dia' => (float) $c->precio_dia,
            'estado' => $c->estadoVigente(), 'orden' => $c->orden, 'nota' => $c->nota, 'fecha' => $c->created_at,
            'cobro' => $conCobro && $c->cobro ? $this->cobros->presentar($c->cobro) : null,
        ];
    }

    private function validarSolicitud(Fabricante $f, EspacioPublicidad $e, ?int $categoriaId, int $dias, Carbon $desde, Carbon $hasta): void
    {
        $error = fn (string $campo, string $m) => throw ValidationException::withMessages([$campo => $m]);
        if (! $e->activo) {
            $error('espacio_id', 'Ese espacio no está disponible por ahora.');
        }
        if ($f->estado !== Fabricante::APROBADO) {
            $error('espacio_id', 'Tu empresa debe estar aprobada por JCB para contratar publicidad.');
        }
        if (! in_array($dias, EspacioPublicidad::DIAS, true)) {
            $error('dias', 'Elige 7, 15 o 30 días.');
        }
        if ($desde->lt(today()) || $desde->gt(today()->addDays(self::DIAS_ADELANTE))) {
            $error('desde', 'La fecha de inicio debe estar entre hoy y los próximos '.self::DIAS_ADELANTE.' días.');
        }
        if ($e->ubicacion === EspacioPublicidad::CATEGORIA && ! $categoriaId) {
            $error('categoria_id', 'Elige la categoría.');
        }
        $tieneProductos = Producto::visibles()->where('fabricante_id', $f->id)
            ->when($categoriaId, fn ($q, $id) => $q->where('categoria_id', $id))->exists();
        if (! $tieneProductos) {
            $error($categoriaId ? 'categoria_id' : 'espacio_id', $categoriaId ? 'No tienes productos publicados en esa categoría.' : 'Necesitas al menos un producto publicado.');
        }
        $propia = $e->contrataciones()->where('fabricante_id', $f->id)
            ->whereIn('estado', [ContratacionPublicidad::SOLICITADO, ...ContratacionPublicidad::OCUPAN])
            ->when($categoriaId, fn ($q, $id) => $q->where('categoria_id', $id))
            ->whereDate('desde', '<=', $hasta)->whereDate('hasta', '>=', $desde)->first();
        if ($propia) {
            $error('desde', "Ya tienes {$propia->codigo} en ese espacio y esas fechas.");
        }
        if ($this->ocupados($e, $categoriaId, $desde, $hasta) >= $e->cupos) {
            $error('desde', "«{$e->nombre}» no tiene cupo en esas fechas. Prueba con otra fecha de inicio.");
        }
    }

    private function asegurarSolicitado(ContratacionPublicidad $c): void
    {
        if ($c->estado !== ContratacionPublicidad::SOLICITADO) {
            throw ValidationException::withMessages(['contratacion' => "La publicidad {$c->codigo} ya fue resuelta."]);
        }
    }
}
