<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\EmpresaDocumento;
use App\Models\EvaluacionCriterio;
use App\Models\Fabricante;
use App\Services\DocumentoService;
use App\Services\EmpresaService;
use App\Support\Reglas;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Evaluación de fabricantes: expediente (documentos), puntajes y decisión. */
class EvaluacionController extends Controller
{
    public function __construct(private readonly DocumentoService $documentos, private readonly EmpresaService $empresas) {}

    public function index(): JsonResponse
    {
        $totalTipos = $this->documentos->tipos('fabricante')->count();

        return response()->json([
            'reglas' => ['documentos_minimos' => (int) Reglas::valor('aprobacion_documentos_minimos'), 'puntaje_minimo' => (float) Reglas::valor('aprobacion_puntaje_minimo'), 'total_documentos' => $totalTipos],
            'fabricantes' => Fabricante::orderBy('razon_social')->get()->map(fn (Fabricante $f) => [
                'id' => $f->id, 'razon_social' => $f->razon_social, 'rubro' => $f->rubro, 'estado' => $f->estado,
                'documentos_verificados' => $f->documentosVerificados(), 'puntaje' => $f->puntajePromedio(),
            ]),
        ]);
    }

    public function show(Fabricante $fabricante): JsonResponse
    {
        return response()->json($this->detalle($fabricante));
    }

    public function documento(Request $request, Fabricante $fabricante, EmpresaDocumento $documento): JsonResponse
    {
        $this->asegurarDe($fabricante, $documento);
        $datos = $request->validate(['verificado' => ['required', 'boolean']]);
        $this->documentos->marcar($documento, $datos['verificado'], $request->user());

        return response()->json($this->detalle($fabricante->fresh()));
    }

    public function puntajes(Request $request, Fabricante $fabricante): JsonResponse
    {
        $datos = $request->validate(['puntajes' => ['required', 'array'], 'puntajes.*' => ['required', 'integer', 'between:1,5']],
            [], ['puntajes.*' => 'puntaje']);
        $this->empresas->evaluar($fabricante, $datos['puntajes'], $request->user());

        return response()->json($this->detalle($fabricante->fresh()));
    }

    public function decision(Request $request, Fabricante $fabricante): JsonResponse
    {
        $datos = $request->validate(['decision' => ['required', Rule::in(['aprobar', 'pedir_informacion', 'rechazar'])]]);
        $this->empresas->accionFabricante($fabricante, $datos['decision']);

        return response()->json(['message' => match ($datos['decision']) {
            'aprobar' => 'Fabricante aprobado.', 'pedir_informacion' => 'Fabricante en revisión.', default => 'Fabricante rechazado.',
        }] + $this->detalle($fabricante->fresh()));
    }

    private function detalle(Fabricante $f): array
    {
        $puntajes = $f->evaluaciones()->pluck('puntaje', 'criterio_id');

        return [
            'fabricante' => ['id' => $f->id, 'razon_social' => $f->razon_social, 'ruc' => $f->ruc, 'rubro' => $f->rubro,
                'punto_produccion' => $f->punto_produccion, 'ciudad' => $f->ciudad, 'estado' => $f->estado,
                'contacto' => $f->contacto, 'contacto_cargo' => $f->contacto_cargo, 'telefono' => $f->telefono, 'correo' => $f->correo,
                'persona' => $f->only(Fabricante::PERSONA), 'cuenta' => $f->only(Fabricante::CUENTA)],
            'documentos' => $this->documentos->expediente($f),
            'criterios' => EvaluacionCriterio::orderBy('orden')->get()->map(fn ($c) => ['id' => $c->id, 'nombre' => $c->nombre, 'puntaje' => $puntajes[$c->id] ?? null]),
            'puntaje' => $f->puntajePromedio(),
            'documentos_verificados' => $f->documentosVerificados(),
            'motivo_no_aprobable' => $f->motivoNoAprobable(),
            'acciones' => collect(['aprobar' => Fabricante::APROBADO, 'pedir_informacion' => Fabricante::EN_REVISION, 'rechazar' => Fabricante::RECHAZADO])
                ->filter(fn ($destino) => $f->puedePasarA($destino))->keys()->values(),
        ];
    }

    private function asegurarDe(Fabricante $f, EmpresaDocumento $d): void
    {
        if ($d->documentable_type !== $f->getMorphClass() || $d->documentable_id !== $f->id) {
            throw new NotFoundHttpException('El documento no pertenece a este fabricante.');
        }
    }
}
