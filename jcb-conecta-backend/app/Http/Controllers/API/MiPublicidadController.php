<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Categoria;
use App\Models\ContratacionPublicidad;
use App\Models\EspacioPublicidad;
use App\Models\Fabricante;
use App\Models\Producto;
use App\Models\TipoCambio;
use App\Services\DocumentoService;
use App\Services\PublicidadService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/** Mi publicidad (fabricante, D-12): contratar un espacio, pagarlo y ver sus contrataciones. */
class MiPublicidadController extends Controller
{
    public function __construct(private readonly PublicidadService $publicidad) {}

    public function index(Request $request): JsonResponse
    {
        $f = $this->fabricante($request);
        $tc = TipoCambio::vigente();
        $categorias = Producto::visibles()->where('fabricante_id', $f->id)->select('categoria_id');

        return response()->json([
            'contrataciones' => ContratacionPublicidad::where('fabricante_id', $f->id)->with(['espacio', 'categoria', 'cobro'])
                ->latest('id')->limit(100)->get()->map(fn ($c) => $this->publicidad->presentar($c)),
            'espacios' => EspacioPublicidad::where('activo', true)->orderBy('id')->get()->map(fn ($e) => PublicidadController::espacio($e)),
            'categorias' => Categoria::whereIn('id', $categorias)->orderBy('orden')->get(['id', 'nombre']),
            'dias' => EspacioPublicidad::DIAS,
            'dias_adelante' => PublicidadService::DIAS_ADELANTE,
            'aprobado' => $f->estado === Fabricante::APROBADO,
            'tipo_cambio' => $tc ? ['valor' => (float) $tc->valor, 'fecha' => $tc->fecha->toDateString()] : null,
            'pago' => config('membresias.datos_pago'),
        ]);
    }

    public function calcular(Request $request): JsonResponse
    {
        $this->fabricante($request);
        $d = $request->validate([
            'espacio_id' => ['required', 'integer', 'exists:espacios_publicidad,id'],
            'dias' => ['required', 'integer', Rule::in(EspacioPublicidad::DIAS)],
            'moneda' => ['required', Rule::in(['USD', 'PEN'])],
        ]);

        return response()->json($this->publicidad->calcular(EspacioPublicidad::findOrFail($d['espacio_id']), (int) $d['dias'], $d['moneda']));
    }

    public function solicitar(Request $request): JsonResponse
    {
        $f = $this->fabricante($request);
        $d = $request->validate([
            'espacio_id' => ['required', 'integer', 'exists:espacios_publicidad,id'],
            'categoria_id' => ['nullable', 'integer', 'exists:categorias,id'],
            'desde' => ['required', 'date'],
            'dias' => ['required', 'integer', Rule::in(EspacioPublicidad::DIAS)],
            'moneda' => ['required', Rule::in(['USD', 'PEN'])],
            'referencia' => ['required', 'string', 'max:120'],
            'fecha_pago' => ['nullable', 'date', 'before_or_equal:today'],
            'comprobante' => ['required', ...DocumentoService::reglasArchivo()],
        ], [], ['espacio_id' => 'espacio', 'categoria_id' => 'categoría', 'desde' => 'fecha de inicio', 'referencia' => 'referencia del pago',
            'fecha_pago' => 'fecha del pago', 'comprobante' => 'voucher']);
        $c = $this->publicidad->solicitar($f, $d, $request->file('comprobante'), $request->user());

        return response()->json(['message' => "Solicitud {$c->codigo} enviada. JCB la activará al verificar el pago."], 201);
    }

    public function cancelar(Request $request, ContratacionPublicidad $contratacion): JsonResponse
    {
        $f = $this->fabricante($request);
        if ($contratacion->fabricante_id !== $f->id) {
            throw new AccessDeniedHttpException('Esa publicidad no es de tu empresa.');
        }
        $this->publicidad->cancelar($contratacion, $request->user());

        return response()->json(['message' => "Publicidad {$contratacion->codigo} cancelada."]);
    }

    private function fabricante(Request $request): Fabricante
    {
        $e = $request->user()->empresa();

        return $e instanceof Fabricante ? $e : throw new AccessDeniedHttpException('Esta opción es solo para fabricantes.');
    }
}
