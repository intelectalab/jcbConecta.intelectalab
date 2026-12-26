<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Fabricante;
use App\Models\Plan;
use App\Services\CalificacionService;
use App\Services\EmpresaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Fabricantes (JCB): lista por estado, invitación, cambio de estado y de plan. */
class FabricanteController extends Controller
{
    public function __construct(private readonly EmpresaService $empresas) {}

    public function index(Request $request, CalificacionService $calificaciones): JsonResponse
    {
        $request->validate(['estado' => ['nullable', Rule::in(Fabricante::ESTADOS)]]);

        $lista = Fabricante::with('plan:id,nombre')->withCount('productos')
            ->when($request->input('estado'), fn ($q, $e) => $q->where('estado', $e))
            ->orderBy('razon_social')->get();
        $cal = $calificaciones->resumen($lista->pluck('id')->all());

        return response()->json([
            'estados' => Fabricante::ESTADOS,
            'fabricantes' => $lista->map(fn (Fabricante $f) => [
                'id' => $f->id, 'razon_social' => $f->razon_social, 'ruc' => $f->ruc, 'rubro' => $f->rubro,
                'punto_produccion' => $f->punto_produccion, 'plan' => $f->plan->only('id', 'nombre'),
                'estado' => $f->estado, 'fecha_alta' => $f->fecha_alta?->toDateString(), 'productos' => $f->productos_count,
                'calificacion' => $cal[$f->id],
            ]),
            'planes' => Plan::deTipo('fabricante')->get(['id', 'nombre']),
        ]);
    }

    public function invitar(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:160'],
            'rubro' => ['nullable', 'string', 'max:120'],
            'correo' => ['required', 'email', 'max:160', Rule::unique('users', 'email')],
        ], ['correo.unique' => 'Ya existe una cuenta con ese correo.'], ['nombre' => 'nombre del taller o empresa']);
        $f = $this->empresas->invitarFabricante($datos);

        return response()->json(['message' => 'Invitación enviada.', 'id' => $f->id], 201);
    }

    public function estado(Request $request, Fabricante $fabricante): JsonResponse
    {
        $datos = $request->validate(['accion' => ['required', Rule::in(['aprobar', 'pedir_informacion', 'rechazar', 'suspender', 'reactivar'])]]);
        $this->empresas->accionFabricante($fabricante, $datos['accion']);

        return response()->json(['message' => match ($fabricante->estado) {
            Fabricante::APROBADO => $datos['accion'] === 'reactivar' ? 'Fabricante reactivado.' : 'Fabricante aprobado.',
            Fabricante::EN_REVISION => 'Fabricante en revisión.',
            Fabricante::RECHAZADO => 'Fabricante rechazado.',
            default => 'Fabricante suspendido.',
        }, 'estado' => $fabricante->estado]);
    }

    public function plan(Request $request, Fabricante $fabricante): JsonResponse
    {
        $datos = $request->validate(['plan_id' => ['required', 'integer', 'exists:planes,id']]);
        $this->empresas->cambiarPlan($fabricante, Plan::findOrFail($datos['plan_id']));

        return response()->json(['message' => 'Plan actualizado.']);
    }
}
