<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\OrdenEvidencia;
use App\Models\Producto;
use App\Models\ProductoImagen;
use App\Services\MediaService;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * Entrega fotos y videos de productos. Las rutas exigen firma temporal (middleware "signed"):
 * la URL firmada solo la genera la API para quien puede ver el producto.
 */
class MediaController extends Controller
{
    public function imagen(ProductoImagen $imagen, MediaService $media): BinaryFileResponse
    {
        return $this->archivo($media->ruta($imagen->ruta), $imagen->mime);
    }

    public function video(Producto $producto, MediaService $media): BinaryFileResponse
    {
        return $this->archivo($media->ruta($producto->video_ruta), $producto->video_mime);
    }

    public function evidencia(OrdenEvidencia $evidencia, MediaService $media): BinaryFileResponse
    {
        return $this->archivo($media->ruta($evidencia->ruta), $evidencia->mime);
    }

    private function archivo(?string $ruta, ?string $mime): BinaryFileResponse
    {
        if (! $ruta) {
            throw new NotFoundHttpException('El archivo no está disponible.');
        }

        return response()->file($ruta, ['Content-Type' => $mime, 'Cache-Control' => 'private, max-age=3600', 'X-Content-Type-Options' => 'nosniff']);
    }
}
