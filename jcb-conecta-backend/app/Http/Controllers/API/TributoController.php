<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Tributo;
use App\Services\BitacoraService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Impuestos por país (D-36, V9), en Configuración. No se borran: se desactivan. */
class TributoController extends Controller
{
    public function __construct(private readonly BitacoraService $bitacora) {}

    public function index(): JsonResponse
    {
        return response()->json(['paises' => Tributo::PAISES, 'bases' => Tributo::BASES,
            'tributos' => Tributo::orderBy('pais')->orderBy('orden')->orderBy('id')->get()
                ->map(fn (Tributo $t) => ['tasa' => $t->tasa === null ? null : (float) $t->tasa] + $t->only('id', 'pais', 'nombre', 'base', 'nota', 'activo'))]);
    }

    public function store(Request $request): JsonResponse
    {
        return $this->guardar($request, new Tributo(['orden' => (int) Tributo::max('orden') + 1]));
    }

    public function update(Request $request, int $id): JsonResponse
    {
        return $this->guardar($request, Tributo::findOrFail($id));
    }

    private function guardar(Request $request, Tributo $t): JsonResponse
    {
        $d = $request->validate([
            'pais' => ['required', Rule::in(Tributo::PAISES)],
            'nombre' => ['required', 'string', 'max:80', Rule::unique('tributos', 'nombre')->where('pais', $request->input('pais'))->ignore($t->id)],
            'tasa' => ['nullable', 'numeric', 'min:0', 'max:200'],
            'base' => ['required', Rule::in(array_keys(Tributo::BASES))],
            'nota' => ['nullable', 'string', 'max:300'],
            'activo' => ['required', 'boolean'],
        ], ['nombre.unique' => 'Ese país ya tiene un impuesto con ese nombre.'], ['pais' => 'país', 'base' => 'base de cálculo']);
        if ($d['activo'] && ($d['tasa'] ?? null) === null) {
            throw ValidationException::withMessages(['tasa' => 'Escribe la tasa antes de activarlo.']);
        }
        $t->fill(['tasa' => $d['tasa'] ?? null, 'nota' => $d['nota'] ?? null] + $d)->save();
        $tasa = $t->tasa === null ? 'sin tasa' : (float) $t->tasa.' %';
        $this->bitacora->registrar(($t->wasRecentlyCreated ? 'Agregó' : 'Modificó')." el impuesto «{$t->nombre}» de {$t->pais}: {$tasa}, ".($t->activo ? 'activo' : 'inactivo'), 'Configuración', $t);

        return response()->json(['message' => 'Impuesto guardado.', 'id' => $t->id], $t->wasRecentlyCreated ? 201 : 200);
    }
}
