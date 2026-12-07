<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Incidencia;
use App\Models\Orden;
use App\Services\DocumentoOrdenService;
use App\Services\ExpedienteService;
use App\Services\IndicadoresService;
use App\Services\MediaService;
use App\Services\OrdenService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * Órdenes TRADE PROTECT: la misma API para JCB (todas), el comprador (las suyas) y el fabricante (las suyas).
 * Cada consulta parte de OrdenService::visiblesPara: el id que envía el frontend nunca alcanza para ver una orden ajena.
 */
class OrdenController extends Controller
{
    public function __construct(
        private readonly OrdenService $ordenes,
        private readonly ExpedienteService $expediente,
        private readonly IndicadoresService $indicadores,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $parte = $this->ordenes->parte($user);
        $lista = $this->ordenes->visiblesPara($user)->latest('id')->get();

        return response()->json([
            'parte' => $parte,
            'etapas' => Orden::ETAPAS,
            'indicadores' => $this->indicadores->ordenes($lista, $parte === 'fabricante' ? 'valor_mercaderia' : 'total_comprador'),
            'ordenes' => $lista->map(fn (Orden $o) => $this->expediente->fila($o, $parte))->values(),
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        return response()->json($this->expediente->detalle($this->ordenes->propia($request->user(), $id), $request->user()));
    }

    public function hito(Request $request, int $id): JsonResponse
    {
        $o = $this->ordenes->propia($request->user(), $id);
        $d = $request->validate(['numero' => ['required', 'integer', 'between:1,6']]);
        $o = $this->ordenes->avanzarHito($o, (int) $d['numero'], $request->user());

        return response()->json(['message' => 'Hito registrado: '.Orden::ETAPAS[$o->hito_actual].'.']);
    }

    public function terminos(Request $request, int $id): JsonResponse
    {
        $o = $this->ordenes->propia($request->user(), $id);
        $request->validate(['acepto' => ['accepted']], ['acepto.accepted' => 'Debes marcar que aceptas los términos.']);
        $this->ordenes->aceptarTerminos($o, $request->user(), $request->ip());

        return response()->json(['message' => 'Términos aceptados.']);
    }

    public function evidencia(Request $request, int $id): JsonResponse
    {
        $o = $this->ordenes->propia($request->user(), $id);
        $request->validate(['archivo' => MediaService::reglasEvidencia()],
            ['archivo.mimetypes' => 'Solo se aceptan fotos (JPG, PNG o WEBP), video (MP4 o WEBM) o el informe en PDF.',
                'archivo.max' => 'El archivo no puede superar los 100 MB.'], ['archivo' => 'archivo']);
        $e = $this->ordenes->subirEvidencia($o, $request->file('archivo'), $request->user());

        return response()->json(['message' => 'Evidencia cargada.', 'id' => $e->id], 201);
    }

    public function reportarIncidencia(Request $request, int $id): JsonResponse
    {
        $o = $this->ordenes->propia($request->user(), $id);
        $d = $request->validate(['descripcion' => ['required', 'string', 'min:10', 'max:1000']], [], ['descripcion' => 'descripción']);
        $this->ordenes->reportarIncidencia($o, $d['descripcion'], $request->user());

        return response()->json(['message' => 'Incidencia reportada. JCB le hará seguimiento.'], 201);
    }

    public function responderIncidencia(Request $request, int $id, int $incidencia): JsonResponse
    {
        $o = $this->ordenes->propia($request->user(), $id);
        $d = $request->validate(['respuesta' => ['required', 'string', 'max:1000']]);
        $this->ordenes->responderIncidencia($o, $this->incidencia($o, $incidencia), $d['respuesta'], $request->user());

        return response()->json(['message' => 'Respuesta enviada a JCB.']);
    }

    public function resolverIncidencia(Request $request, int $id, int $incidencia): JsonResponse
    {
        $o = $this->ordenes->propia($request->user(), $id);
        $d = $request->validate(['resolucion' => ['required', 'string', 'max:1000']], [], ['resolucion' => 'resolución']);
        $this->ordenes->resolverIncidencia($o, $this->incidencia($o, $incidencia), $d['resolucion'], $request->user());

        return response()->json(['message' => 'Incidencia resuelta.']);
    }

    public function calificar(Request $request, int $id): JsonResponse
    {
        $o = $this->ordenes->propia($request->user(), $id);
        $d = $request->validate(['estrellas' => ['required', 'integer', 'between:1,5'], 'comentario' => ['nullable', 'string', 'max:1000']],
            ['estrellas.required' => 'Elige de 1 a 5 estrellas.']);
        $this->ordenes->calificar($o, (int) $d['estrellas'], $d['comentario'] ?? null, $request->user());

        return response()->json(['message' => 'Gracias por calificar al fabricante.']);
    }

    public function saldo(Request $request, int $id): JsonResponse
    {
        $o = $this->ordenes->propia($request->user(), $id);
        $d = $request->validate(['referencia' => ['required', 'string', 'max:120']], [], ['referencia' => 'referencia del pago']);
        $this->ordenes->registrarPagoSaldo($o, $d['referencia']);

        return response()->json(['message' => 'Pago del saldo registrado.']);
    }

    public function documento(Request $request, int $id, string $clave, DocumentoOrdenService $documentos): Response
    {
        $o = $this->ordenes->propia($request->user(), $id);

        return $documentos->generar($o, $clave, $this->ordenes->parte($request->user()));
    }

    private function incidencia(Orden $o, int $id): Incidencia
    {
        return $o->incidencias()->find($id) ?? throw new NotFoundHttpException('La incidencia no existe.');
    }
}
