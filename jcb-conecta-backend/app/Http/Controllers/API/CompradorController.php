<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Comprador;
use App\Models\EmpresaDocumento;
use App\Models\Fabricante;
use App\Models\Plan;
use App\Models\TipoDocumento;
use App\Services\DocumentoService;
use App\Services\EmpresaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Compradores (JCB): lista, documentos, cambio de estado y de plan. */
class CompradorController extends Controller
{
    public function __construct(private readonly EmpresaService $empresas, private readonly DocumentoService $documentos) {}

    public function index(): JsonResponse
    {
        return response()->json([
            'compradores' => Comprador::with('plan:id,nombre')->orderBy('razon_social')->get()->map(fn (Comprador $c) => [
                'id' => $c->id, 'razon_social' => $c->razon_social, 'rif' => $c->rif, 'ciudad' => $c->ciudad, 'pais' => $c->pais,
                'contacto' => $c->contacto, 'contacto_cargo' => $c->contacto_cargo, 'telefono' => $c->telefono, 'correo' => $c->correo, 'plan' => $c->plan->only('id', 'nombre'), 'estado' => $c->estado,
                'fecha_alta' => $c->fecha_alta?->toDateString(),
            ]),
            'planes' => Plan::deTipo('comprador')->get(['id', 'nombre']),
        ]);
    }

    public function documentos(Comprador $comprador): JsonResponse
    {
        return response()->json(['comprador' => $comprador->only('id', 'razon_social', 'rif', 'estado'), 'persona' => $comprador->only(Fabricante::PERSONA),
            'direccion' => $comprador->direccion, 'rubro' => $comprador->rubro, 'faltan' => $comprador->obligatoriosSinVerificar(),
            'documentos' => $this->documentos->expediente($comprador)]);
    }

    /** E58: el comprador pendiente aún no ingresa; JCB adjunta por él el documento corregido que le envió. Queda por verificar. */
    public function subirDocumento(Request $request, Comprador $comprador): JsonResponse
    {
        $datos = $request->validate([
            'tipo' => ['required', Rule::exists('tipos_documento', 'clave')->where('aplica_a', 'comprador')],
            'archivo' => ['required', ...DocumentoService::reglasArchivo()],
        ], [], ['tipo' => 'tipo de documento']);
        $this->documentos->guardar($comprador, TipoDocumento::where('clave', $datos['tipo'])->firstOrFail(), $request->file('archivo'));

        return $this->documentos($comprador);
    }

    public function verificarDocumento(Request $request, Comprador $comprador, EmpresaDocumento $documento): JsonResponse
    {
        if ($documento->documentable_type !== $comprador->getMorphClass() || $documento->documentable_id !== $comprador->id) {
            throw new NotFoundHttpException('El documento no pertenece a este comprador.');
        }
        $datos = $request->validate(['verificado' => ['required', 'boolean']]);
        $this->documentos->marcar($documento, $datos['verificado'], $request->user());

        return $this->documentos($comprador);
    }

    public function estado(Request $request, Comprador $comprador): JsonResponse
    {
        $datos = $request->validate(['accion' => ['required', Rule::in(['aprobar', 'suspender', 'reactivar'])]]);
        $this->empresas->accionComprador($comprador, $datos['accion']);

        return response()->json(['message' => match ($datos['accion']) {
            'aprobar' => 'Comprador aprobado.', 'suspender' => 'Comprador suspendido.', default => 'Comprador reactivado.',
        }, 'estado' => $comprador->estado]);
    }

    public function plan(Request $request, Comprador $comprador): JsonResponse
    {
        $datos = $request->validate(['plan_id' => ['required', 'integer', 'exists:planes,id']]);
        $this->empresas->cambiarPlan($comprador, Plan::findOrFail($datos['plan_id']));

        return response()->json(['message' => 'Plan actualizado.']);
    }
}
