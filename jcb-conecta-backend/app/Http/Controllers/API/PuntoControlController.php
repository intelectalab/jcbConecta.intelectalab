<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\PuntoControl;
use App\Services\BitacoraService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Puntos de control de la inspección (F2-3, P-53), en Configuración.
 * No se borran: se desactivan. Las inspecciones ya hechas guardan el nombre que tenía cada punto.
 */
class PuntoControlController extends Controller
{
    public function __construct(private readonly BitacoraService $bitacora) {}

    public function index(): JsonResponse
    {
        return response()->json(PuntoControl::orderBy('orden')->orderBy('id')->get(['id', 'nombre', 'descripcion', 'activo', 'orden']));
    }

    public function store(Request $request): JsonResponse
    {
        $d = $request->validate([
            'nombre' => ['required', 'string', 'max:80', Rule::unique('puntos_control', 'nombre')],
            'descripcion' => ['nullable', 'string', 'max:200'],
        ], ['nombre.unique' => 'Ya hay un punto de control con ese nombre.']);
        $p = PuntoControl::create($d + ['activo' => true, 'orden' => (int) PuntoControl::max('orden') + 1]);
        $this->bitacora->registrar("Agregó el punto de control «{$p->nombre}»", 'Configuración', $p);

        return response()->json(['message' => 'Punto de control agregado.', 'id' => $p->id], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $p = PuntoControl::findOrFail($id);
        $d = $request->validate([
            'nombre' => ['sometimes', 'required', 'string', 'max:80', Rule::unique('puntos_control', 'nombre')->ignore($p->id)],
            'descripcion' => ['sometimes', 'nullable', 'string', 'max:200'],
            'activo' => ['sometimes', 'boolean'],
            'mover' => ['sometimes', Rule::in(['arriba', 'abajo'])],
        ], ['nombre.unique' => 'Ya hay un punto de control con ese nombre.']);
        if (($d['activo'] ?? true) === false && PuntoControl::where('activo', true)->whereKeyNot($p->id)->doesntExist()) {
            return response()->json(['message' => 'Debe quedar al menos un punto de control activo.', 'errors' => ['activo' => ['Debe quedar al menos un punto de control activo.']]], 422);
        }
        DB::transaction(function () use ($p, $d) {
            if (isset($d['mover'])) {
                $this->mover($p, $d['mover']);
            }
            $p->update(collect($d)->only('nombre', 'descripcion', 'activo')->all());
        });
        $accion = isset($d['activo']) ? ($d['activo'] ? 'Activó' : 'Desactivó') : 'Modificó';
        $this->bitacora->registrar("{$accion} el punto de control «{$p->nombre}»", 'Configuración', $p);

        return response()->json(['message' => 'Punto de control actualizado.']);
    }

    /** Intercambia el orden con el punto vecino. */
    private function mover(PuntoControl $p, string $direccion): void
    {
        $lista = PuntoControl::orderBy('orden')->orderBy('id')->lockForUpdate()->get()->values();
        $i = $lista->search(fn ($x) => $x->id === $p->id);
        $j = $direccion === 'arriba' ? $i - 1 : $i + 1;
        if ($j < 0 || $j >= $lista->count()) {
            return;
        }
        [$lista[$i], $lista[$j]] = [$lista[$j], $lista[$i]];
        foreach ($lista as $n => $x) {
            $x->update(['orden' => $n + 1]);
        }
        $p->orden = $lista->search(fn ($x) => $x->id === $p->id) + 1;
    }
}
