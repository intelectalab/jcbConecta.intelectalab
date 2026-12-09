<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Orden;
use App\Services\DocumentoService;
use App\Services\MediaService;
use App\Services\TradingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Compras y trading (JCB, F2-2): cadena de 5 pasos de las órdenes en modalidad B. */
class TradingController extends Controller
{
    public function __construct(private readonly TradingService $trading) {}

    public function index(Request $request): JsonResponse
    {
        $ordenes = $this->trading->ordenes()->map(fn (Orden $o) => $this->trading->resumen($o))->values();

        return response()->json([
            'puede_editar' => $request->user()->puede('trading', 'editar'),
            'pasos' => array_values(\App\Models\OrdenCompraNacional::PASOS),
            'ordenes' => $ordenes,
        ]);
    }

    public function emitir(Request $request, int $id): JsonResponse
    {
        $n = $this->trading->emitir($this->trading->orden($id), $request->user());

        return response()->json(['message' => "Orden de compra nacional {$n->codigo} emitida."], 201);
    }

    public function facturaFabricante(Request $request, int $id): JsonResponse
    {
        $d = $this->validarFactura($request, false);
        $this->trading->facturaFabricante($this->trading->orden($id), $d['numero'], $request->file('archivo'), $request->user());

        return response()->json(['message' => 'Factura del fabricante registrada.']);
    }

    public function propiedad(Request $request, int $id): JsonResponse
    {
        $this->trading->propiedad($this->trading->orden($id), $request->user());

        return response()->json(['message' => 'La mercadería ya es de JCB.']);
    }

    public function inventario(Request $request, int $id): JsonResponse
    {
        $this->trading->inventario($this->trading->orden($id), $request->user());

        return response()->json(['message' => 'Ingreso a inventario registrado.']);
    }

    public function facturaExportacion(Request $request, int $id): JsonResponse
    {
        $d = $this->validarFactura($request, true);
        $this->trading->facturaExportacion($this->trading->orden($id), $d['numero'], $request->file('archivo'), $request->user());

        return response()->json(['message' => 'Factura de exportación registrada: la cadena está completa.']);
    }

    public function documento(int $id, string $tipo, MediaService $media): BinaryFileResponse
    {
        [$ruta, $mime, $nombre] = $this->trading->rutaDocumento($this->trading->orden($id), $tipo);
        $archivo = $media->ruta($ruta) ?? throw new NotFoundHttpException('El documento no tiene archivo.');

        return \App\Support\Descarga::archivo($archivo, $mime, $nombre);
    }

    /** La factura de exportación es un PDF (P-52); la del fabricante puede ser PDF o imagen. */
    private function validarFactura(Request $request, bool $soloPdf): array
    {
        return $request->validate([
            'numero' => ['required', 'string', 'max:40'],
            'archivo' => ['required', ...($soloPdf ? ['file', 'mimes:pdf', 'max:10240'] : DocumentoService::reglasArchivo())],
        ], ['archivo.mimes' => $soloPdf ? 'La factura de exportación debe ser un PDF.' : 'La factura debe ser PDF o imagen (JPG, PNG o WEBP).'],
            ['numero' => 'número de factura', 'archivo' => 'archivo de la factura']);
    }
}
