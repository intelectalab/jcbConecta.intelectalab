<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Orden;
use App\Services\DocumentoOrdenService;
use App\Services\ExpedienteService;
use App\Services\IndicadoresService;
use App\Services\MediaService;
use App\Services\OrdenService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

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
        $d = $request->validate(['referencia' => ['required', 'string', 'max:120'], 'monto' => ['required', 'numeric', 'gt:0', 'max:10000000']], [],
            ['referencia' => 'número de operación', 'monto' => 'monto recibido']);
        $this->ordenes->registrarPagoSaldo($o, $d['referencia'], (float) $d['monto'], $request->user());

        return response()->json(['message' => 'Pago del saldo registrado. Falta que otra persona lo confirme.']);
    }

    /** D-34: confirmar o devolver el pago del saldo que registró otra persona. */
    public function resolverSaldo(Request $request, int $id): JsonResponse
    {
        $o = $this->ordenes->propia($request->user(), $id);
        $d = $request->validate(['accion' => ['required', 'in:confirmar,devolver'], 'motivo' => ['required_if:accion,devolver', 'nullable', 'string', 'max:300']],
            ['motivo.required_if' => 'Escribe por qué se devuelve.']);
        $this->ordenes->resolverSaldo($o, $d['accion'] === 'confirmar', $d['motivo'] ?? null, $request->user());

        return response()->json(['message' => $d['accion'] === 'confirmar' ? "Saldo de {$o->codigo} confirmado." : "El pago del saldo de {$o->codigo} se devolvió para registrarlo de nuevo."]);
    }

    public function documento(Request $request, int $id, string $clave, DocumentoOrdenService $documentos): Response
    {
        $o = $this->ordenes->propia($request->user(), $id);

        return $documentos->generar($o, $clave, $this->ordenes->parte($request->user()));
    }
}
