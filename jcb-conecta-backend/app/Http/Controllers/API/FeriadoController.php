<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Feriado;
use App\Services\BitacoraService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Feriados de Configuración (P-60): no cuentan como días hábiles en los plazos de los casos. */
class FeriadoController extends Controller
{
    public function __construct(private readonly BitacoraService $bitacora) {}

    public function index(Request $request): JsonResponse
    {
        $anio = (int) ($request->query('anio') ?: now()->year);

        return response()->json([
            'anio' => $anio,
            'feriados' => Feriado::whereYear('fecha', $anio)->orderBy('fecha')->get(['id', 'fecha', 'descripcion'])
                ->map(fn (Feriado $f) => ['id' => $f->id, 'fecha' => $f->fecha->toDateString(), 'descripcion' => $f->descripcion]),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $d = $request->validate([
            'fecha' => ['required', 'date', Rule::unique('feriados', 'fecha')->whereNull('deleted_at')],
            'descripcion' => ['required', 'string', 'max:120'],
        ], ['fecha.unique' => 'Ya hay un feriado en esa fecha.']);
        // E67: si ese día ya tuvo un feriado que se quitó, vuelve con la nueva descripción.
        $f = Feriado::onlyTrashed()->whereDate('fecha', $d['fecha'])->first() ?? new Feriado;
        $f->fill($d)->forceFill(['deleted_at' => null])->save();
        $this->bitacora->registrar("Agregó el feriado {$f->fecha->format('d/m/Y')} ({$f->descripcion})", 'Configuración', $f);

        return response()->json(['message' => 'Feriado agregado.', 'id' => $f->id], 201);
    }

    public function destroy(int $id): JsonResponse
    {
        $f = Feriado::findOrFail($id);
        $f->delete();
        $this->bitacora->registrar("Quitó el feriado {$f->fecha->format('d/m/Y')} ({$f->descripcion})", 'Configuración', $f);

        return response()->json(['message' => 'Feriado quitado. Puedes restaurarlo desde la Papelera.']);
    }
}
