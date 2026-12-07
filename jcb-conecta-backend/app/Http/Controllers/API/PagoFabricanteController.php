<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Orden;
use App\Models\PagoFabricante;
use App\Services\IndicadoresService;
use App\Services\MediaService;
use App\Services\OrdenService;
use App\Services\PagoFabricanteService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Pagos al fabricante y registro económico (JCB). */
class PagoFabricanteController extends Controller
{
    public function __construct(private readonly OrdenService $ordenes) {}

    public function index(Request $request, IndicadoresService $indicadores): JsonResponse
    {
        $lista = $this->ordenes->visiblesPara($request->user())->with('pagosFabricante')->where('hito_actual', '>=', 1)->latest('id')->get();

        return response()->json([
            'indicadores' => $indicadores->pagosFabricante($lista),
            'ordenes' => $lista->map(fn (Orden $o) => [
                'id' => $o->id, 'codigo' => $o->codigo, 'fabricante' => $o->fabricante->razon_social, 'modalidad' => $o->modalidad,
                'modalidad_nombre' => Orden::MODALIDADES[$o->modalidad], 'etapa' => $o->etapa(),
                'valor' => (float) $o->valor_mercaderia, 'monto_jcb' => (float) $o->monto_jcb,
                'pagado' => $o->pagadoFabricante(), 'saldo' => $o->saldoFabricante(),
            ])->values(),
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $o = $this->ordenes->propia($request->user(), $id);
        if ($o->hito_actual < 1) {
            throw new NotFoundHttpException('La orden aún no tiene anticipo confirmado.');
        }

        return response()->json([
            'id' => $o->id, 'codigo' => $o->codigo, 'fabricante' => $o->fabricante->razon_social,
            'modalidad' => $o->modalidad, 'modalidad_nombre' => Orden::MODALIDADES[$o->modalidad],
            'valor' => (float) $o->valor_mercaderia, 'pagado' => $o->pagadoFabricante(), 'saldo' => $o->saldoFabricante(),
            'documentos' => PagoFabricante::DOCUMENTOS[$o->modalidad],
            'pagos' => $o->pagosFabricante->map(fn (PagoFabricante $p) => ['id' => $p->id, 'fecha' => $p->fecha->toDateString(), 'monto' => (float) $p->monto,
                'referencia' => $p->referencia, 'concepto' => $p->concepto, 'comprobante' => $p->comprobante_ruta !== null, 'comprobante_nombre' => $p->comprobante_nombre]),
        ]);
    }

    public function store(Request $request, int $id, PagoFabricanteService $pagos): JsonResponse
    {
        $o = $this->ordenes->propia($request->user(), $id);
        $d = $request->validate([
            'monto' => ['required', 'numeric', 'gt:0', 'max:10000000'],
            'fecha' => ['required', 'date', 'before_or_equal:today'],
            'referencia' => ['required', 'string', 'max:120'],
            'concepto' => ['required', 'string', 'max:160'],
            // E34: el mismo límite que los documentos (PDF hasta 10 MB e imágenes hasta 5 MB).
            'comprobante' => ['nullable', ...\App\Services\DocumentoService::reglasArchivo()],
        ], ['monto.gt' => 'Indica un importe válido.', 'fecha.before_or_equal' => 'La fecha del pago no puede ser futura.',
            'comprobante.mimes' => 'El comprobante debe ser PDF o imagen (JPG, PNG o WEBP).'],
            ['monto' => 'importe', 'referencia' => 'comprobante u operación']);
        $p = $pagos->registrar($o, $d, $request->file('comprobante'));

        return response()->json(['message' => 'Pago de '.\App\Support\Formato::monto($p->monto).' registrado.'], 201);
    }

    public function comprobante(Request $request, int $pago, MediaService $media): BinaryFileResponse
    {
        $p = PagoFabricante::find($pago) ?? throw new NotFoundHttpException('El pago no existe.');
        $this->ordenes->propia($request->user(), $p->orden_id);
        $ruta = $media->ruta($p->comprobante_ruta) ?? throw new NotFoundHttpException('El pago no tiene comprobante.');

        return \App\Support\Descarga::archivo($ruta, $p->comprobante_mime, $p->comprobante_nombre);
    }
}
