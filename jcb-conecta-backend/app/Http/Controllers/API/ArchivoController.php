<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\EmpresaDocumento;
use App\Services\DocumentoService;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Entrega archivos privados solo a quien tiene permiso (regla 8). */
class ArchivoController extends Controller
{
    public function documento(Request $request, EmpresaDocumento $documento, DocumentoService $documentos): BinaryFileResponse
    {
        if (! $documentos->puedeVer($request->user(), $documento)) {
            throw new AccessDeniedHttpException('No tienes permiso para ver este documento.');
        }
        $ruta = $documentos->contenido($documento) ?? throw new NotFoundHttpException('El archivo no está disponible.');

        return \App\Support\Descarga::archivo($ruta, $documento->mime, $documento->nombre_original);
    }
}
