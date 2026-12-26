<?php

namespace App\Services;

use App\Models\Orden;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/**
 * Documentos PDF de la orden. Cada parte recibe solo lo que le corresponde (P-34):
 *  - Proforma: comprador y JCB (lo que paga el comprador).
 *  - Orden de compra: fabricante y JCB (valor de la mercadería, sin montos de JCB).
 *  - Acta de recepción: comprador y JCB, cuando la mercadería llegó al almacén.
 *  - Constancia de entrega: las tres partes, con la orden entregada.
 */
class DocumentoOrdenService
{
    public const DOCUMENTOS = [
        'proforma' => ['titulo' => 'Proforma', 'partes' => [null, 'comprador']],
        'orden_compra' => ['titulo' => 'Orden de compra', 'partes' => [null, 'fabricante']],
        'acta_recepcion' => ['titulo' => 'Acta de recepción', 'partes' => [null, 'comprador']],
        'constancia_entrega' => ['titulo' => 'Constancia de entrega', 'partes' => [null, 'comprador', 'fabricante']],
        'guia_remision' => ['titulo' => 'Guía de remisión', 'partes' => [null, 'comprador', 'fabricante']],
        'packing_list' => ['titulo' => 'Packing list', 'partes' => [null, 'comprador']],
        'factura_comercial' => ['titulo' => 'Factura comercial', 'partes' => [null, 'comprador']],
    ];

    public function __construct(private readonly BitacoraService $bitacora, private readonly ConfiguracionService $config) {}

    public function generar(Orden $o, string $clave, ?string $parte): Response
    {
        $doc = self::DOCUMENTOS[$clave] ?? throw ValidationException::withMessages(['documento' => 'El documento no existe.']);
        if (! in_array($parte, $doc['partes'], true)) {
            throw new AccessDeniedHttpException('Este documento no está disponible para tu cuenta.');
        }
        $error = match ($clave) {
            'acta_recepcion' => $o->recepcion ? null : 'La mercadería aún no se recibe en el almacén de JCB.',
            'constancia_entrega' => $o->hito_actual === 6 ? null : 'La orden aún no se entrega al comprador.',
            'guia_remision', 'packing_list', 'factura_comercial' => $o->hito_actual >= 4 ? null : 'El documento se genera cuando la orden se despacha desde Gamarra.',
            default => null,
        };
        if ($error) {
            throw ValidationException::withMessages(['documento' => $error]);
        }
        // E68: la orden llega con pocas columnas del comprador; la factura necesita su RIF.
        $o->load('comprador');
        $o->loadMissing(['cotizacion', 'fabricante', 'producto', 'recepcion', 'hitos', 'cotizacion.variantes', 'envio']);
        $this->bitacora->registrar("Descargó {$doc['titulo']} de {$o->codigo}", 'TRADE PROTECT', $o);

        // Subconjunto de la fuente: el PDF lleva solo los caracteres usados (pesa decenas de KB y no casi 1 MB).
        return Pdf::setOption(['isFontSubsettingEnabled' => true])->loadView("pdf.{$clave}", [
            'o' => $o, 'titulo' => $doc['titulo'], 'jcb' => config('jcb.empresa'), 'parte' => $parte,
            'etapas' => Orden::ETAPAS, 'emitido' => now(), 'bultos' => $clave === 'packing_list' ? $this->bultos($o) : null,
        ])->setPaper('a4')->download("{$doc['titulo']} {$o->codigo}.pdf");
    }

    /**
     * Detalle por bulto del packing list: con la ficha de embalaje usa sus bultos y peso; si aún no existe,
     * los estima con los parámetros de costeo (unidades por bulto y kg por prenda) y lo indica.
     */
    private function bultos(Orden $o): array
    {
        $e = $o->envio;
        $estimado = ! ($e?->bultos && $e?->peso_kg);
        $n = $estimado ? (int) ceil($o->cantidad / max(1, (int) $this->config->valor('costeo_unidades_bulto', 60))) : $e->bultos;
        $peso = $estimado ? round($o->cantidad * (float) $this->config->valor('costeo_kg_prenda', 0.28), 2) : (float) $e->peso_kg;
        $base = intdiv($o->cantidad, $n);
        $resto = $o->cantidad % $n;
        $filas = [];
        for ($i = 1; $i <= $n; $i++) {
            $filas[] = ['numero' => $i, 'unidades' => $base + ($i <= $resto ? 1 : 0), 'peso' => round($peso / $n, 2)];
        }

        return ['filas' => $filas, 'total' => $n, 'peso' => $peso, 'estimado' => $estimado, 'dimensiones' => $e?->dimensiones];
    }

    /** Estado de cuenta del comprador en PDF (los mismos datos que la pantalla). */
    public function estadoCuenta(array $datos): Response
    {
        return Pdf::setOption(['isFontSubsettingEnabled' => true])->loadView('pdf.estado_cuenta', [
            'd' => $datos, 'titulo' => 'Estado de cuenta', 'jcb' => config('jcb.empresa'), 'emitido' => now(),
        ])->setPaper('a4')->download('Estado de cuenta.pdf');
    }
}
