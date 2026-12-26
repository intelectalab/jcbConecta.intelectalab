<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Consolidado;
use App\Models\DocumentoExportacion;
use App\Models\Envio;
use App\Models\Orden;
use App\Models\TramoExportacion;
use App\Services\ExportacionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

/** Consolidación y exportación (JCB, F2-4): consolidados, órdenes por consolidar, documentos y tracking por tramos. */
class ExportacionController extends Controller
{
    public function __construct(private readonly ExportacionService $exportacion) {}

    public function index(Request $request): JsonResponse
    {
        $consolidados = Consolidado::with(['ordenes.comprador:id,razon_social,ciudad', 'ordenes.fabricante:id,razon_social', 'ordenes.producto:id,nombre',
            'ordenes.envio', 'historial.registrador:id,name', 'documentos.subidor:id,name'])->latest('id')->get();
        $disponibles = $this->exportacion->disponibles()->with(['comprador:id,razon_social,ciudad', 'fabricante:id,razon_social', 'producto:id,nombre', 'envio'])
            ->latest('id')->get();

        return response()->json([
            'puede_editar' => $request->user()->puede('exportacion', 'editar'),
            'vias' => Envio::VIAS,
            'estados' => Consolidado::ESTADOS,
            'tramos' => collect(Envio::VIAS)->mapWithKeys(fn ($v) => [$v => TramoExportacion::deVia($v)]),
            'disponibles' => $disponibles->map(fn (Orden $o) => $this->fila($o))->values(),
            'consolidados' => $consolidados->map(fn (Consolidado $c) => [
                'id' => $c->id, 'codigo' => $c->codigo, 'via' => $c->via, 'destino' => $c->destino, 'estado' => $c->estado,
                'bultos' => $c->bultos, 'peso_kg' => $c->peso_kg, 'volumen_m3' => $c->volumen_m3, 'transportista' => $c->transportista,
                'guia' => $c->guia, 'observaciones' => $c->observaciones, 'creado' => $c->created_at,
                'tramos' => $c->tramos, 'tramo_actual' => $c->tramo_actual, 'tramo' => $c->tramoActual(),
                'historial' => $c->historial->map(fn ($h) => ['indice' => $h->indice, 'nombre' => $h->nombre, 'fecha' => $h->fecha->toDateString(),
                    'nota' => $h->nota, 'registrado_por' => $h->registrador?->name])->values(),
                'ordenes' => $c->ordenes->map(fn (Orden $o) => $this->fila($o))->values(),
                'documentos' => collect(Consolidado::DOCUMENTOS)->map(function ($titulo, $tipo) use ($c) {
                    $doc = $c->documentos->firstWhere('tipo', $tipo);

                    return ['tipo' => $tipo, 'titulo' => $titulo, 'generado' => $tipo === 'packing_list',
                        'cargado' => $tipo === 'packing_list' ? $c->ordenes->isNotEmpty() : $doc !== null,
                        'numero' => $doc?->numero, 'fecha' => $doc?->fecha?->toDateString(), 'nombre' => $doc?->nombre, 'subido_por' => $doc?->subidor?->name];
                })->values(),
            ])->values(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $d = $request->validate($this->reglas() + [
            'via' => ['required', Rule::in(Envio::VIAS)],
            'destino' => ['required', 'string', 'max:160'],
            'ordenes' => ['required', 'array', 'min:1', 'max:200'],
            'ordenes.*' => ['integer'],
        ], ['ordenes.required' => 'Selecciona al menos una orden.'], ['via' => 'vía']);
        $c = $this->exportacion->crear($d, $request->user());

        return response()->json(['message' => "Consolidado {$c->codigo} creado con {$c->ordenes->count()} orden(es).", 'id' => $c->id], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $d = $request->validate($this->reglas() + ['ordenes' => ['sometimes', 'array', 'min:1', 'max:200'], 'ordenes.*' => ['integer']]);
        $c = $this->exportacion->actualizar(Consolidado::findOrFail($id), $d, $request->user());

        return response()->json(['message' => "Consolidado {$c->codigo} guardado."]);
    }

    public function destroy(int $id): JsonResponse
    {
        $c = Consolidado::findOrFail($id);
        $this->exportacion->eliminar($c);

        return response()->json(['message' => "Consolidado {$c->codigo} eliminado: sus órdenes quedan libres para consolidar."]);
    }

    public function avanzar(Request $request, int $id): JsonResponse
    {
        $d = $request->validate([
            'tramo' => ['required', 'integer', 'min:1'],
            'fecha' => ['required', 'date', 'before_or_equal:today'],
            'nota' => ['nullable', 'string', 'max:300'],
        ], ['fecha.before_or_equal' => 'La fecha no puede ser futura.']);
        $c = Consolidado::findOrFail($id);
        $this->exportacion->avanzar($c, (int) $d['tramo'], $d['fecha'], $d['nota'] ?? null, $request->user());
        $c->refresh();

        return response()->json(['message' => "Tracking de {$c->codigo} actualizado: {$c->tramoActual()}."]);
    }

    public function subirDocumento(Request $request, int $id, string $tipo): JsonResponse
    {
        abort_unless(array_key_exists($tipo, Consolidado::DOCUMENTOS) && $tipo !== 'packing_list', 404);
        $d = $request->validate([
            'archivo' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:20480'],
            'numero' => ['nullable', 'string', 'max:80'],
            'fecha' => ['nullable', 'date'],
        ], ['archivo.mimes' => 'Sube un PDF o una imagen (JPG o PNG).']);
        $c = Consolidado::findOrFail($id);
        $this->exportacion->subirDocumento($c, $tipo, $d['archivo'], $d['numero'] ?? null, $d['fecha'] ?? null, $request->user());

        return response()->json(['message' => Consolidado::DOCUMENTOS[$tipo].' cargado.']);
    }

    public function documento(int $id, string $tipo): Response
    {
        $c = Consolidado::findOrFail($id);
        if ($tipo === 'packing_list') {
            return $this->exportacion->packingList($c);
        }
        $doc = DocumentoExportacion::where('consolidado_id', $c->id)->where('tipo', $tipo)->first();
        abort_unless($doc && Storage::disk('local')->exists($doc->ruta), 404, 'El documento aún no se carga.');

        return Storage::disk('local')->response($doc->ruta, $doc->nombre, ['Content-Type' => $doc->mime]);
    }

    private function reglas(): array
    {
        return [
            'bultos' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'peso_kg' => ['nullable', 'numeric', 'gt:0', 'max:1000000'],
            'volumen_m3' => ['nullable', 'numeric', 'gt:0', 'max:100000'],
            'transportista' => ['nullable', 'string', 'max:160'],
            'guia' => ['nullable', 'string', 'max:80'],
            'observaciones' => ['nullable', 'string', 'max:1000'],
        ];
    }

    private function fila(Orden $o): array
    {
        return ['id' => $o->id, 'codigo' => $o->codigo, 'comprador' => $o->comprador->razon_social, 'comprador_id' => $o->comprador_id, 'ciudad' => $o->comprador->ciudad,
            'fabricante' => $o->fabricante->razon_social, 'fabricante_id' => $o->fabricante_id, 'producto' => $o->producto->nombre, 'producto_id' => $o->producto_id, 'cantidad' => $o->cantidad, 'etapa' => $o->etapa(),
            'bultos' => $o->envio?->bultos, 'peso_kg' => $o->envio?->peso_kg, 'via' => $o->envio?->via];
    }
}
