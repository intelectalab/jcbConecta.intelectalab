<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\ContratacionPublicidad;
use App\Models\EspacioPublicidad;
use App\Services\PublicidadService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Publicidad (JCB, P-48): contrataciones por aprobar, espacios con precio y cupos, y orden de exposición. */
class PublicidadController extends Controller
{
    public function __construct(private readonly PublicidadService $publicidad) {}

    public function index(): JsonResponse
    {
        $contrataciones = ContratacionPublicidad::with(['espacio', 'fabricante', 'categoria', 'cobro.empresa', 'cobro.resueltoPor:id,name'])
            ->orderByRaw('estado = ? desc', [ContratacionPublicidad::SOLICITADO])->latest('id')->limit(300)->get();

        return response()->json([
            'contrataciones' => $contrataciones->map(fn ($c) => $this->publicidad->presentar($c)),
            'espacios' => EspacioPublicidad::orderBy('id')->get()->map(fn (EspacioPublicidad $e) => $this->espacio($e)),
        ]);
    }

    public function actualizarEspacio(Request $request, EspacioPublicidad $espacio): JsonResponse
    {
        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:120'],
            'descripcion' => ['nullable', 'string', 'max:255'],
            'cupos' => ['required', 'integer', 'min:1', 'max:20'],
            'precio_dia' => ['required', 'numeric', 'min:0', 'max:10000'],
            'activo' => ['required', 'boolean'],
        ], [], ['precio_dia' => 'precio por día']);
        $this->publicidad->actualizarEspacio($espacio, $datos, $request->user());

        return response()->json(['message' => "Espacio «{$espacio->nombre}» actualizado.", 'espacio' => $this->espacio($espacio->fresh())]);
    }

    public function aprobar(Request $request, ContratacionPublicidad $contratacion): JsonResponse
    {
        $this->publicidad->aprobar($contratacion, $request->user());

        return response()->json(['message' => "Publicidad {$contratacion->codigo} aprobada."]);
    }

    public function rechazar(Request $request, ContratacionPublicidad $contratacion): JsonResponse
    {
        $datos = $request->validate(['nota' => ['required', 'string', 'max:255']], [], ['nota' => 'motivo']);
        $this->publicidad->rechazar($contratacion, $datos['nota'], $request->user());

        return response()->json(['message' => "Publicidad {$contratacion->codigo} rechazada."]);
    }

    public function ordenar(Request $request, ContratacionPublicidad $contratacion): JsonResponse
    {
        $datos = $request->validate(['orden' => ['nullable', 'integer', 'min:1', 'max:99']]);
        $this->publicidad->ordenar($contratacion, $datos['orden'] ?? null);

        return response()->json(['message' => $contratacion->orden ? "Orden de {$contratacion->codigo}: {$contratacion->orden}." : "{$contratacion->codigo} rota con las demás."]);
    }

    /** Espacio con su ocupación de hoy (en el destacado por categoría, cuántas categorías tienen marca). */
    public static function espacio(EspacioPublicidad $e): array
    {
        $vigentes = $e->contrataciones()->vigentes();

        return $e->only('id', 'ubicacion', 'nombre', 'descripcion', 'cupos', 'activo') + [
            'precio_dia' => (float) $e->precio_dia,
            'ocupados_hoy' => $e->ubicacion === EspacioPublicidad::CATEGORIA ? $vigentes->distinct()->count('categoria_id') : $vigentes->count(),
        ];
    }
}
