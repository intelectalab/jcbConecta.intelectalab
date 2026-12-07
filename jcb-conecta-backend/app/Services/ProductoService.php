<?php

namespace App\Services;

use App\Models\Fabricante;
use App\Models\Producto;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Reglas de negocio de los productos: límites del plan, edición, pausa, borrado y moderación. */
class ProductoService
{
    public function __construct(
        private readonly MediaService $media,
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
        private readonly DuracionVideoService $duracionVideo,
        private readonly FiltroContactoService $filtro,
    ) {}

    /** Uso del plan del fabricante: productos usados y límites. */
    public function usoPlan(Fabricante $f): array
    {
        $plan = $f->plan;

        return ['plan' => $plan->nombre, 'productos' => $f->productos()->count(), 'limite_productos' => $plan->limite_productos,
            'video_max_segundos' => $plan->video_max_segundos];
    }

    /**
     * @param  array<int, UploadedFile>  $imagenes
     */
    public function crear(Fabricante $f, array $datos, array $imagenes, ?UploadedFile $video, ?int $duracion): Producto
    {
        $plan = $f->plan;
        if ($plan->limite_productos !== null && $f->productos()->count() >= $plan->limite_productos) {
            throw ValidationException::withMessages(['nombre' => "Llegaste al límite de {$plan->limite_productos} productos del plan {$plan->nombre}."]);
        }
        $this->validarVideo($f, $video, $duracion);
        $this->exigirTextosSinContacto($datos);

        $p = DB::transaction(function () use ($f, $datos, $imagenes, $video, $duracion) {
            $p = $f->productos()->create($this->campos($datos) + ['estado' => Producto::EN_REVISION]);
            foreach (array_values($imagenes) as $i => $img) {
                $this->media->guardarImagen($p, $img, $i);
            }
            if ($video) {
                $this->media->guardarVideo($p, $video, $duracion);
            }
            $this->sincronizarVariantes($p, $datos['variantes'] ?? []);
            $this->bitacora->registrar("Subió el producto «{$p->nombre}» (en revisión)", 'Catálogo', $p);

            return $p;
        });
        $this->notificaciones->aModulo('catalogo_moderacion', "Producto «{$p->nombre}» por moderar", '/catalogo-videos');

        return $p;
    }

    /**
     * Edición. Cambiar precio, mínimo o datos de un producto publicado se publica de inmediato (P-30);
     * cambiar fotos o video lo devuelve a revisión, y un producto rechazado vuelve a revisión al editarlo.
     */
    public function actualizar(Producto $p, array $datos, array $imagenesNuevas, array $quitarImagenes, ?UploadedFile $video, ?int $duracion, bool $quitarVideo): Producto
    {
        $this->validarVideo($p->fabricante, $video, $duracion);
        $this->exigirTextosSinContacto($datos);
        $restantes = $p->imagenes()->whereNotIn('id', $quitarImagenes)->count();
        if ($restantes + count($imagenesNuevas) > Producto::MAX_IMAGENES) {
            throw ValidationException::withMessages(['imagenes' => 'Un producto puede tener hasta '.Producto::MAX_IMAGENES.' fotos.']);
        }

        DB::transaction(function () use ($p, $datos, $imagenesNuevas, $quitarImagenes, $video, $duracion, $quitarVideo) {
            $cambiaMedia = $imagenesNuevas || $quitarImagenes || $video || $quitarVideo;
            $p->update($this->campos($datos));
            $p->imagenes()->whereIn('id', $quitarImagenes)->get()->each->delete();
            $orden = (int) $p->imagenes()->max('orden') + 1;
            foreach (array_values($imagenesNuevas) as $i => $img) {
                $this->media->guardarImagen($p, $img, $orden + $i);
            }
            if ($quitarVideo && ! $video) {
                $p->update(['video_ruta' => null, 'video_mime' => null, 'video_duracion_segundos' => null]);
            }
            if ($video) {
                $this->media->guardarVideo($p, $video, $duracion);
            }
            $this->sincronizarVariantes($p, $datos['variantes'] ?? []);

            $aRevision = $p->estado === Producto::RECHAZADO || ($p->estado === Producto::PUBLICADO && $cambiaMedia);
            if ($aRevision) {
                $p->update(['estado' => Producto::EN_REVISION, 'motivo_rechazo' => null]);
            }
            $this->bitacora->registrar("Editó el producto «{$p->nombre}»".($aRevision ? ' (vuelve a revisión)' : ''), 'Catálogo', $p);
        });
        if ($p->estado === Producto::EN_REVISION) {
            $this->notificaciones->aModulo('catalogo_moderacion', "Producto «{$p->nombre}» por moderar", '/catalogo-videos');
        }

        return $p->fresh();
    }

    public function alternarPausa(Producto $p): Producto
    {
        $destino = $p->estadoAlAlternarPausa() ?? throw ValidationException::withMessages(['estado' => 'Un producto rechazado no se puede pausar; edítalo para enviarlo de nuevo a revisión.']);
        $p->update(['estado' => $destino]);
        $this->bitacora->registrar(($destino === Producto::PAUSADO ? 'Pausó' : 'Reactivó')." el producto «{$p->nombre}»", 'Catálogo', $p);
        if ($destino === Producto::EN_REVISION) {
            $this->notificaciones->aModulo('catalogo_moderacion', "Producto «{$p->nombre}» por moderar", '/catalogo-videos');
        }

        return $p;
    }

    public function eliminar(Producto $p): void
    {
        $p->delete();
        $this->bitacora->registrar("Eliminó el producto «{$p->nombre}»", 'Catálogo', $p);
    }

    public function moderar(Producto $p, bool $publicar, ?string $motivo): Producto
    {
        if ($p->estado !== Producto::EN_REVISION) {
            throw ValidationException::withMessages(['decision' => 'Solo se moderan productos en revisión.']);
        }
        $p->update($publicar
            ? ['estado' => Producto::PUBLICADO, 'publicado_at' => now(), 'motivo_rechazo' => null]
            : ['estado' => Producto::RECHAZADO, 'motivo_rechazo' => $motivo]);
        $this->bitacora->registrar(($publicar ? 'Publicó' : 'Rechazó')." el producto «{$p->nombre}»", 'Catálogo', $p);
        $this->notificaciones->enviar($p->fabricante->usuarios()->get(), 'novedades',
            "Tu producto «{$p->nombre}» fue ".($publicar ? 'publicado' : 'rechazado').($motivo && ! $publicar ? ": {$motivo}" : '.'), '/mis-productos');

        return $p;
    }

    /**
     * Valida el video con la duración leída en el servidor (Q2) y la deja en $duracion.
     * El dato que envía el navegador solo sirve para el aviso previo en pantalla.
     */
    private function validarVideo(Fabricante $f, ?UploadedFile $video, ?int &$duracion): void
    {
        if (! $video) {
            return;
        }
        $duracion = $this->duracionVideo->segundos($video)
            ?? throw ValidationException::withMessages(['video' => 'No se pudo leer la duración del video. Exporta el archivo como MP4 e inténtalo de nuevo.']);
        $max = $f->plan->video_max_segundos;
        if ($max !== null && $duracion > $max) {
            throw ValidationException::withMessages(['video' => "Tu plan {$f->plan->nombre} permite videos de hasta ".self::duracion($max).'. Tu video dura '.self::duracion($duracion).'.']);
        }
    }

    public static function duracion(int $s): string
    {
        return intdiv($s, 60).':'.str_pad((string) ($s % 60), 2, '0', STR_PAD_LEFT).' min';
    }

    private function campos(array $d): array
    {
        return array_intersect_key($d, array_flip(['categoria_id', 'nombre', 'precio_unitario', 'precio_incluye_impuesto', 'pedido_minimo',
            'tallas', 'composicion', 'gramaje', 'tejido', 'cuidado', 'capacidad_mensual', 'dias_produccion']));
    }

    /** Reemplaza las variantes (color x talla con stock). Las anteriores quedan con borrado lógico. */
    private function sincronizarVariantes(Producto $p, array $variantes): void
    {
        $p->variantes()->get()->each->delete();
        foreach ($variantes as $v) {
            $p->variantes()->create(['color' => trim($v['color']), 'talla' => trim($v['talla']), 'stock' => (int) $v['stock']]);
        }
    }

    public function esDe(User $user, Producto $p): bool
    {
        $e = $user->empresa();

        return $e instanceof Fabricante && $p->fabricante_id === $e->id;
    }

    /** E13: los textos de la ficha los ven los compradores (y un producto publicado se actualiza sin moderación, P-30). */
    private function exigirTextosSinContacto(array $d): void
    {
        $campos = array_intersect_key($d, array_flip(['nombre', 'composicion', 'gramaje', 'tejido', 'cuidado', 'tallas']));
        foreach ($d['variantes'] ?? [] as $i => $v) {
            $campos["variantes.{$i}.color"] = $v['color'] ?? null;
            $campos["variantes.{$i}.talla"] = $v['talla'] ?? null;
        }
        $this->filtro->exigirSinContacto($campos);
    }
}
