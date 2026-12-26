<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Envio;
use App\Models\Orden;
use App\Services\EnvioService;
use App\Services\MediaService;
use App\Services\OrdenService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Embalaje y envío (JCB): ficha por orden desde "Control de calidad". */
class EnvioController extends Controller
{
    public function __construct(private readonly OrdenService $ordenes) {}

    public function index(Request $request): JsonResponse
    {
        $lista = $this->ordenes->visiblesPara($request->user())->with(['envio', 'movimientos', 'consolidados:id,codigo'])->vigentes()->where('hito_actual', '>=', 3)->latest('id')->get();

        return response()->json([
            'vias' => Envio::VIAS,
            'ordenes' => $lista->map(fn (Orden $o) => [
                'id' => $o->id, 'codigo' => $o->codigo, 'comprador' => $o->comprador->razon_social, 'comprador_id' => $o->comprador_id, 'ciudad' => $o->comprador->ciudad,
                'producto' => $o->producto->nombre, 'producto_id' => $o->producto_id, 'cantidad' => $o->cantidad, 'hito' => $o->hito_actual, 'etapa' => $o->etapa(),
                'saldo_almacen' => $o->saldoAlmacen(), 'estado' => Envio::estadoDe($o->envio), 'consolidado' => $o->consolidado()?->codigo,
                'envio' => $o->envio ? $o->envio->only('bultos', 'peso_kg', 'dimensiones', 'observaciones', 'consignatario', 'destino', 'ruta', 'via', 'transportista', 'guia')
                    + ['fecha_salida' => $o->envio->fecha_salida?->toDateString(), 'fecha_entrega' => $o->envio->fecha_entrega?->toDateString(), 'foto' => $o->envio->foto_ruta !== null] : null,
            ])->values(),
        ]);
    }

    public function guardar(Request $request, int $id, EnvioService $envios): JsonResponse
    {
        $o = $this->ordenes->propia($request->user(), $id);
        $d = $request->validate([
            'bultos' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'peso_kg' => ['nullable', 'numeric', 'gt:0', 'max:1000000'],
            'dimensiones' => ['nullable', 'string', 'max:60'],
            'observaciones' => ['nullable', 'string', 'max:1000'],
            'foto' => ['nullable', ...MediaService::reglasImagen()],
            'consignatario' => ['nullable', 'string', 'max:160'],
            'destino' => ['nullable', 'string', 'max:160'],
            'ruta' => ['nullable', 'string', 'max:200'],
            'via' => ['nullable', Rule::in(Envio::VIAS)],
            'transportista' => ['nullable', 'string', 'max:160'],
            'guia' => ['nullable', 'string', 'max:80'],
            'fecha_salida' => ['nullable', 'date', 'before_or_equal:today'],
            'fecha_entrega' => ['nullable', 'date', 'after_or_equal:fecha_salida', 'before_or_equal:today'],
        ], [
            'fecha_salida.before_or_equal' => 'La fecha de salida no puede ser futura.',
            'fecha_entrega.before_or_equal' => 'La fecha de entrega no puede ser futura.',
            'fecha_entrega.after_or_equal' => 'La entrega no puede ser anterior a la salida.',
        ], ['peso_kg' => 'peso total', 'via' => 'modalidad de transporte', 'guia' => 'número de guía', 'fecha_salida' => 'fecha de salida', 'fecha_entrega' => 'fecha de entrega']);
        // Para salir o entregar se exige la ficha completa.
        if (! empty($d['fecha_salida'])) {
            $request->validate(['consignatario' => 'required', 'destino' => 'required', 'via' => 'required', 'transportista' => 'required', 'guia' => 'required',
                'bultos' => 'required', 'peso_kg' => 'required'], [], ['via' => 'modalidad de transporte', 'guia' => 'número de guía', 'peso_kg' => 'peso total']);
        }
        unset($d['foto']);
        $e = $envios->guardar($o, $d, $request->file('foto'), $request->user());

        return response()->json(['message' => $e->fecha_entrega ? "Entrega registrada: {$o->codigo} pasa a «Entregado al comprador»." : 'Embalaje y envío guardados.']);
    }

    public function foto(Request $request, int $id, MediaService $media): BinaryFileResponse
    {
        $o = $this->ordenes->propia($request->user(), $id);
        $ruta = $media->ruta($o->envio?->foto_ruta) ?? throw new NotFoundHttpException('El envío no tiene foto.');

        return response()->file($ruta, ['Content-Type' => $o->envio->foto_mime, 'X-Content-Type-Options' => 'nosniff']);
    }
}
