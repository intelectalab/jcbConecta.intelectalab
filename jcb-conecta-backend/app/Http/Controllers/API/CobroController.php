<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Cobro;
use App\Services\CobroService;
use App\Services\MediaService;
use App\Support\Descarga;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Voucher de un cobro (F2-5): lo ve la empresa dueña o JCB con acceso a Membresías o a Publicidad. */
class CobroController extends Controller
{
    public function comprobante(Request $request, Cobro $cobro, CobroService $cobros, MediaService $media): BinaryFileResponse
    {
        if (! $cobros->puedeVer($request->user(), $cobro)) {
            throw new AccessDeniedHttpException('No tienes permiso para ver este voucher.');
        }
        $ruta = $media->ruta($cobro->comprobante_ruta) ?? throw new NotFoundHttpException('El cobro no tiene voucher.');

        return Descarga::archivo($ruta, $cobro->comprobante_mime, $cobro->comprobante_nombre);
    }
}
