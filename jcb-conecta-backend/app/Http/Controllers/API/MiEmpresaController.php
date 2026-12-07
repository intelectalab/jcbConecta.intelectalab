<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Comprador;
use App\Models\DireccionEntrega;
use App\Models\EvaluacionCriterio;
use App\Models\Fabricante;
use App\Models\Plan;
use App\Models\TipoDocumento;
use App\Services\BitacoraService;
use App\Services\DocumentoService;
use App\Services\MembresiaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/**
 * Portal de la empresa del usuario (comprador o fabricante).
 * Todo se filtra por la empresa del usuario autenticado: nunca se acepta un id de empresa del frontend.
 */
class MiEmpresaController extends Controller
{
    public function __construct(
        private readonly DocumentoService $documentos,
        private readonly BitacoraService $bitacora,
        private readonly MembresiaService $membresias,
    ) {}

    public function show(Request $request): JsonResponse
    {
        $e = $this->empresa($request);
        $comun = ['tipo' => $e->tipoEmpresa(), 'razon_social' => $e->razon_social, 'contacto' => $e->contacto, 'correo' => $e->correo,
            'telefono' => $e->telefono, 'ciudad' => $e->ciudad, 'estado' => $e->estado, 'fecha_alta' => $e->fecha_alta?->toDateString(),
            'plan' => MembresiaController::plan($e->plan)];

        $propio = $e instanceof Fabricante
            ? ['identificador' => $e->ruc, 'etiqueta_identificador' => 'RUC', 'rubro' => $e->rubro, 'punto_produccion' => $e->punto_produccion]
            : ['identificador' => $e->rif, 'etiqueta_identificador' => 'RIF', 'pais' => $e->pais];

        return response()->json($comun + $propio + ['documentos' => $this->documentos->expediente($e)]);
    }

    public function update(Request $request): JsonResponse
    {
        $e = $this->empresa($request);
        $datos = $request->validate([
            'contacto' => ['required', 'string', 'max:120'],
            'telefono' => ['nullable', 'string', 'max:40'],
            'correo' => ['nullable', 'email', 'max:160'],
            'ciudad' => ['required', 'string', 'max:80'],
            'punto_produccion' => [$e instanceof Fabricante ? 'required' : 'prohibited', 'string', 'max:200'],
        ], [], ['contacto' => 'persona de contacto', 'telefono' => 'teléfono', 'punto_produccion' => 'punto de producción']);
        $e->update($datos);
        $this->bitacora->registrar("Actualizó los datos de «{$e->razon_social}»", 'Mi cuenta', $e);

        return response()->json(['message' => 'Datos guardados.']);
    }

    public function subirDocumento(Request $request): JsonResponse
    {
        $e = $this->empresa($request);
        $datos = $request->validate([
            'tipo' => ['required', Rule::exists('tipos_documento', 'clave')->where('aplica_a', $e->tipoEmpresa())],
            'archivo' => array_merge(['required'], DocumentoService::reglasArchivo()),
        ], [], ['tipo' => 'tipo de documento']);
        $this->documentos->guardar($e, TipoDocumento::where('clave', $datos['tipo'])->firstOrFail(), $request->file('archivo'));

        return response()->json(['message' => 'Documento enviado a revisión.'], 201);
    }

    /** Mi verificación (fabricante): documentos y evaluación de JCB. */
    public function verificacion(Request $request): JsonResponse
    {
        $f = $this->empresa($request);
        if (! $f instanceof Fabricante) {
            throw new AccessDeniedHttpException;
        }
        $puntajes = $f->evaluaciones()->pluck('puntaje', 'criterio_id');

        return response()->json([
            'estado' => $f->estado,
            'documentos' => $this->documentos->expediente($f),
            'documentos_verificados' => $f->documentosVerificados(),
            'criterios' => EvaluacionCriterio::orderBy('orden')->get()->map(fn ($c) => ['nombre' => $c->nombre, 'puntaje' => $puntajes[$c->id] ?? null]),
        ]);
    }

    public function direcciones(Request $request): JsonResponse
    {
        return response()->json($this->comprador($request)->direcciones()->orderByDesc('principal')->orderBy('nombre')
            ->get(['id', 'nombre', 'direccion', 'principal']));
    }

    public function agregarDireccion(Request $request): JsonResponse
    {
        $c = $this->comprador($request);
        $datos = $request->validate(['nombre' => ['required', 'string', 'max:120'], 'direccion' => ['nullable', 'string', 'max:255']],
            ['nombre.required' => 'Indica un nombre.'], ['direccion' => 'dirección y ciudad']);
        $d = $c->direcciones()->create($datos + ['principal' => ! $c->direcciones()->exists()]);
        $this->bitacora->registrar("Agregó la dirección de entrega «{$d->nombre}»", 'Mi cuenta', $d);

        return response()->json(['message' => 'Dirección agregada.'], 201);
    }

    public function hacerPrincipal(Request $request, int $id): JsonResponse
    {
        $c = $this->comprador($request);
        $d = $c->direcciones()->findOrFail($id);
        DB::transaction(function () use ($c, $d) {
            $c->direcciones()->update(['principal' => false]);
            $d->update(['principal' => true]);
        });

        return response()->json(['message' => 'Dirección principal actualizada.']);
    }

    /** Mi membresía: planes de su tipo, plan actual y solicitud pendiente. */
    public function membresia(Request $request): JsonResponse
    {
        $e = $this->empresa($request);
        $pendiente = $this->membresias->solicitudPendiente($e);

        return response()->json([
            'plan_actual_id' => $e->plan_id,
            'premio_hasta' => $e->premio_hasta?->toDateString(),
            'plan_base' => $e->planBase?->nombre,
            'planes' => Plan::deTipo($e->tipoEmpresa())->get()->map(fn ($p) => MembresiaController::plan($p)),
            'solicitud_pendiente' => $pendiente ? ['plan' => $pendiente->plan->nombre, 'fecha' => $pendiente->created_at] : null,
        ]);
    }

    public function solicitarPlan(Request $request): JsonResponse
    {
        $e = $this->empresa($request);
        $datos = $request->validate(['plan_id' => ['required', 'exists:planes,id']]);
        $s = $this->membresias->solicitar($e, Plan::findOrFail($datos['plan_id']), $request->user());

        return response()->json(['message' => "Solicitud enviada. JCB activará el plan {$s->plan->nombre} al confirmar el pago."], 201);
    }

    private function empresa(Request $request): Comprador|Fabricante
    {
        return $request->user()->empresa() ?? throw new AccessDeniedHttpException('Esta opción es solo para cuentas de empresa.');
    }

    private function comprador(Request $request): Comprador
    {
        $e = $this->empresa($request);

        return $e instanceof Comprador ? $e : throw new AccessDeniedHttpException('Esta opción es solo para compradores.');
    }
}
