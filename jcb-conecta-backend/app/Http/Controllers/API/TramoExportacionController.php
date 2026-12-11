<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Envio;
use App\Models\TramoExportacion;
use App\Services\BitacoraService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Tramos del tracking por vía (F2-4, P-56), en Configuración. No se borran: se desactivan.
 * «Entregado al comprador» es el último tramo de toda vía y no se configura. Los consolidados guardan sus tramos al crearse.
 */
class TramoExportacionController extends Controller
{
    public function __construct(private readonly BitacoraService $bitacora) {}

    public function index(): JsonResponse
    {
        $tramos = TramoExportacion::orderBy('orden')->orderBy('id')->get(['id', 'via', 'nombre', 'activo', 'orden']);

        return response()->json(['final' => TramoExportacion::ENTREGADO,
            'vias' => collect(Envio::VIAS)->map(fn ($v) => ['via' => $v, 'tramos' => $tramos->where('via', $v)->values()])->values()]);
    }

    public function store(Request $request): JsonResponse
    {
        $d = $request->validate([
            'via' => ['required', Rule::in(Envio::VIAS)],
            'nombre' => ['required', 'string', 'max:120', Rule::notIn([TramoExportacion::ENTREGADO]),
                Rule::unique('tramos_exportacion', 'nombre')->where('via', $request->input('via'))],
        ], ['nombre.unique' => 'Esa vía ya tiene un tramo con ese nombre.', 'nombre.not_in' => '«Entregado al comprador» ya es el último tramo de toda vía.']);
        $t = TramoExportacion::create($d + ['activo' => true, 'orden' => (int) TramoExportacion::where('via', $d['via'])->max('orden') + 1]);
        $this->bitacora->registrar("Agregó el tramo «{$t->nombre}» a la vía {$t->via}", 'Configuración', $t);

        return response()->json(['message' => 'Tramo agregado.', 'id' => $t->id], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $t = TramoExportacion::findOrFail($id);
        $d = $request->validate([
            'nombre' => ['sometimes', 'required', 'string', 'max:120', Rule::notIn([TramoExportacion::ENTREGADO]),
                Rule::unique('tramos_exportacion', 'nombre')->where('via', $t->via)->ignore($t->id)],
            'activo' => ['sometimes', 'boolean'],
            'mover' => ['sometimes', Rule::in(['arriba', 'abajo'])],
        ], ['nombre.unique' => 'Esa vía ya tiene un tramo con ese nombre.', 'nombre.not_in' => '«Entregado al comprador» ya es el último tramo de toda vía.']);
        if (($d['activo'] ?? true) === false && TramoExportacion::where('via', $t->via)->where('activo', true)->whereKeyNot($t->id)->doesntExist()) {
            return response()->json(['message' => 'Cada vía necesita al menos un tramo activo antes de la entrega.',
                'errors' => ['activo' => ['Cada vía necesita al menos un tramo activo antes de la entrega.']]], 422);
        }
        DB::transaction(function () use ($t, $d) {
            if (isset($d['mover'])) {
                $lista = TramoExportacion::where('via', $t->via)->orderBy('orden')->orderBy('id')->lockForUpdate()->get()->values();
                $i = $lista->search(fn ($x) => $x->id === $t->id);
                $j = $d['mover'] === 'arriba' ? $i - 1 : $i + 1;
                if ($j >= 0 && $j < $lista->count()) {
                    [$lista[$i], $lista[$j]] = [$lista[$j], $lista[$i]];
                    foreach ($lista as $n => $x) {
                        $x->update(['orden' => $n + 1]);
                    }
                }
            }
            $t->update(collect($d)->only('nombre', 'activo')->all());
        });
        $this->bitacora->registrar("Modificó el tramo «{$t->nombre}» de la vía {$t->via}", 'Configuración', $t);

        return response()->json(['message' => 'Tramo actualizado.']);
    }
}
