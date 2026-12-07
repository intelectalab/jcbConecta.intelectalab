<?php

namespace App\Services;

use App\Models\OrdenEvidencia;
use App\Models\Producto;
use App\Models\ProductoImagen;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;

/**
 * Fotos y videos de productos (regla 8): se validan, se guardan en el disco privado y se entregan
 * con URL firmada de corta duración. La API solo genera la URL para quien puede ver el producto.
 */
class MediaService
{
    public const IMAGENES = ['jpg', 'jpeg', 'png', 'webp'];
    public const MAX_KB_IMAGEN = 5120;
    public const VIDEOS = ['video/mp4', 'video/webm'];
    public const MAX_KB_VIDEO = 102400;
    public const MINUTOS_URL = 60;

    public static function reglasImagen(): array
    {
        return ['image', 'mimes:'.implode(',', self::IMAGENES), 'max:'.self::MAX_KB_IMAGEN];
    }

    public static function reglasVideo(): array
    {
        return ['file', 'mimetypes:'.implode(',', self::VIDEOS), 'max:'.self::MAX_KB_VIDEO];
    }

    public function guardarImagen(Producto $p, UploadedFile $archivo, int $orden): ProductoImagen
    {
        $ruta = $archivo->storeAs("productos/{$p->id}/imagenes", Str::uuid().'.'.strtolower($archivo->extension()), 'local');

        return $p->imagenes()->create(['ruta' => $ruta, 'mime' => $archivo->getMimeType(), 'orden' => $orden]);
    }

    public function guardarVideo(Producto $p, UploadedFile $archivo, int $duracion): void
    {
        $ruta = $archivo->storeAs("productos/{$p->id}/video", Str::uuid().'.'.strtolower($archivo->extension()), 'local');
        $p->update(['video_ruta' => $ruta, 'video_mime' => $archivo->getMimeType(), 'video_duracion_segundos' => $duracion]);
    }

    public function urlImagen(ProductoImagen $img): string
    {
        return URL::temporarySignedRoute('media.imagen', now()->addMinutes(self::MINUTOS_URL), ['imagen' => $img->id]);
    }

    public function urlVideo(Producto $p): ?string
    {
        return $p->video_ruta ? URL::temporarySignedRoute('media.video', now()->addMinutes(self::MINUTOS_URL), ['producto' => $p->id]) : null;
    }

    /** Evidencia de producción: la API solo la entrega dentro del expediente de quien puede ver la orden. */
    public function urlEvidencia(OrdenEvidencia $e): string
    {
        return URL::temporarySignedRoute('media.evidencia', now()->addMinutes(self::MINUTOS_URL), ['evidencia' => $e->id]);
    }

    /** Evidencias: fotos y videos como los del producto, y el informe de calidad en PDF. */
    public static function reglasEvidencia(): array
    {
        // E34: cada tipo con su límite: imágenes 5 MB, PDF 10 MB (como los documentos) y videos 100 MB.
        return ['required', 'file', 'mimetypes:image/jpeg,image/png,image/webp,'.implode(',', self::VIDEOS).',application/pdf', 'max:'.self::MAX_KB_VIDEO,
            function ($atributo, $archivo, $fallar) {
                if (! $archivo instanceof \Illuminate\Http\UploadedFile) {
                    return;
                }
                $mime = (string) $archivo->getMimeType();
                $limite = str_starts_with($mime, 'image/') ? self::MAX_KB_IMAGEN : ($mime === 'application/pdf' ? DocumentoService::MAX_KB_PDF : null);
                if ($limite && $archivo->getSize() > $limite * 1024) {
                    $fallar((str_starts_with($mime, 'image/') ? 'Las imágenes' : 'Los PDF').' no deben pesar más de '.($limite / 1024).' MB.');
                }
            }];
    }

    public function ruta(?string $relativa): ?string
    {
        return $relativa && Storage::disk('local')->exists($relativa) ? Storage::disk('local')->path($relativa) : null;
    }
}
