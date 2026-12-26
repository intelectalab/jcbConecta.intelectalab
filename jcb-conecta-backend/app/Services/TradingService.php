<?php

namespace App\Services;

use App\Models\Orden;
use App\Models\OrdenCompraNacional;
use App\Models\User;
use App\Support\Formato;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * Compras y trading (F2-2, flujo 3.3): en la modalidad B, JCB compra al fabricante y vende al comprador.
 * Cada paso guarda quién lo hizo y su documento. El pago al proveedor (paso 2) sigue el flujo de pagos con aprobación
 * y se cumple cuando el saldo del fabricante llega a cero. La factura de exportación se registra con su número y PDF (P-52).
 */
class TradingService
{
    private const MODULO = 'trading';

    private const BITACORA = 'Compras y trading';

    public function __construct(
        private readonly BitacoraService $bitacora,
        private readonly SecuenciaService $secuencias,
        private readonly NotificacionService $notificaciones,
    ) {}

    /** Órdenes de modalidad B con anticipo confirmado. */
    public function ordenes(): Collection
    {
        return $this->consulta()->latest('id')->get();
    }

    public function orden(int $id): Orden
    {
        return $this->consulta()->find($id) ?? throw new NotFoundHttpException('La orden no está en trading (modalidad B con anticipo confirmado).');
    }

    private function consulta(): \Illuminate\Database\Eloquent\Builder
    {
        return Orden::query()->with(['comprador:id,razon_social', 'fabricante:id,razon_social', 'ordenCompraNacional', 'pagosFabricante', 'ajustesFabricante'])
            ->where('modalidad', 'B')->where('hito_actual', '>=', 1);
    }

    /** Datos de la cadena de una orden: costo, venta, margen, dueño de la mercadería y los 5 pasos. */
    public function resumen(Orden $o): array
    {
        $n = $o->ordenCompraNacional;
        $costo = $o->totalFabricante();
        $venta = (float) $o->total_comprador;
        $pasos = $this->pasos($o);
        $hechos = count(array_filter($pasos, fn ($p) => $p['hecho']));

        return [
            'id' => $o->id, 'codigo' => $o->codigo, 'comprador' => $o->comprador->razon_social, 'comprador_id' => $o->comprador_id, 'fabricante' => $o->fabricante->razon_social, 'fabricante_id' => $o->fabricante_id,
            'etapa' => $o->etapa(), 'cancelada' => $o->estaCancelada(),
            'costo' => $costo, 'venta' => $venta, 'margen' => round($venta - $costo, 2),
            'margen_pct' => $venta > 0 ? round(($venta - $costo) / $venta * 100, 1) : 0.0,
            'pagado' => $o->pagadoFabricante(), 'saldo_fabricante' => $o->saldoFabricante(),
            'duenio' => $n?->propiedad_at ? 'JCB' : 'Fabricante',
            'orden_nacional' => $n?->codigo, 'pasos_hechos' => $hechos,
            'siguiente' => $o->estaCancelada() ? null : collect($pasos)->firstWhere('hecho', false)['nombre'] ?? null,
            'pasos' => $pasos,
            'factura_fabricante' => $n?->factura_fabricante_numero ? ['numero' => $n->factura_fabricante_numero, 'archivo' => $n->factura_fabricante_ruta !== null] : null,
            'factura_exportacion' => $n?->factura_exportacion_numero ? ['numero' => $n->factura_exportacion_numero, 'archivo' => $n->factura_exportacion_ruta !== null] : null,
        ];
    }

    /** Paso 1: emite la orden de compra nacional por el valor de la mercadería. */
    public function emitir(Orden $o, User $user): OrdenCompraNacional
    {
        $this->exigir($user, $o);
        if ($o->ordenCompraNacional) {
            throw ValidationException::withMessages(['paso' => "Ya se emitió la orden de compra nacional {$o->ordenCompraNacional->codigo}."]);
        }

        return DB::transaction(function () use ($o, $user) {
            $n = $o->ordenCompraNacional()->create(['codigo' => $this->secuencias->ordenNacional(), 'monto' => $o->valor_mercaderia,
                'emitida_por' => $user->id, 'emitida_at' => now()]);
            $this->bitacora->registrar("Emitió la orden de compra nacional {$n->codigo} por ".Formato::monto($n->monto)." ({$o->codigo})", self::BITACORA, $n);

            return $n;
        });
    }

    /** Factura del fabricante a JCB: se registra antes de pasar la propiedad. */
    public function facturaFabricante(Orden $o, string $numero, UploadedFile $archivo, User $user): void
    {
        $n = $this->nacional($user, $o);
        if ($n->propiedad_at) {
            throw ValidationException::withMessages(['numero' => 'La mercadería ya es de JCB: la factura del fabricante no se cambia.']);
        }
        $n->update(['factura_fabricante_numero' => $numero] + $this->archivo($o, $archivo, 'factura_fabricante'));
        $this->bitacora->registrar("Registró la factura del fabricante {$numero} en {$n->codigo}", self::BITACORA, $n);
    }

    /** Paso 3: la mercadería pasa a ser de JCB (pagada por completo y con la factura del fabricante). */
    public function propiedad(Orden $o, User $user): void
    {
        $n = $this->nacional($user, $o);
        $error = match (true) {
            $n->propiedad_at !== null => 'La mercadería ya es de JCB.',
            $o->saldoFabricante() > 0 => 'Falta pagar al fabricante '.Formato::monto($o->saldoFabricante()).' (paso «Pago al proveedor»).',
            ! $n->factura_fabricante_numero => 'Registra primero la factura del fabricante a JCB.',
            default => null,
        };
        $this->fallarSi($error);
        $n->update(['propiedad_at' => now(), 'propiedad_por' => $user->id]);
        $this->bitacora->registrar("La mercadería de {$o->codigo} pasó a ser de JCB ({$n->codigo})", self::BITACORA, $n);
    }

    /** Paso 4: ingreso a inventario, cuando la mercadería ya se recibió en el almacén de JCB. */
    public function inventario(Orden $o, User $user): void
    {
        $n = $this->nacional($user, $o);
        $error = match (true) {
            $n->inventario_at !== null => 'La mercadería ya ingresó al inventario.',
            ! $n->propiedad_at => 'Primero la mercadería debe pasar a ser de JCB.',
            $o->hito_actual < 5 => 'La mercadería aún no se recibió en el almacén de JCB.',
            default => null,
        };
        $this->fallarSi($error);
        $n->update(['inventario_at' => now(), 'inventario_por' => $user->id]);
        $this->bitacora->registrar("Ingresó a inventario la mercadería de {$o->codigo} como propia de JCB ({$n->codigo})", self::BITACORA, $n);
    }

    /** Paso 5: factura de exportación de JCB al comprador, emitida en el facturador de JCB (P-52). */
    public function facturaExportacion(Orden $o, string $numero, UploadedFile $pdf, User $user): void
    {
        $n = $this->nacional($user, $o);
        $error = match (true) {
            $n->factura_exportacion_at !== null => "La factura de exportación {$n->factura_exportacion_numero} ya está registrada.",
            ! $n->inventario_at => 'Primero registra el ingreso a inventario.',
            default => null,
        };
        $this->fallarSi($error);
        $n->update(['factura_exportacion_numero' => $numero, 'factura_exportacion_at' => now(), 'factura_exportacion_por' => $user->id]
            + $this->archivo($o, $pdf, 'factura_exportacion'));
        $this->bitacora->registrar("Registró la factura de exportación {$numero} de {$o->codigo} ({$n->codigo})", self::BITACORA, $n);
        $this->notificaciones->aModulo('pagos_fabricante', "{$o->codigo}: cadena de trading completa (factura {$numero})", '/trading');
    }

    /** Ruta privada de un documento de la cadena: tipo = fabricante o exportacion. */
    public function rutaDocumento(Orden $o, string $tipo): array
    {
        $n = $o->ordenCompraNacional ?? throw new NotFoundHttpException('La orden aún no tiene orden de compra nacional.');
        $campo = $tipo === 'fabricante' ? 'factura_fabricante' : 'factura_exportacion';

        return [$n->{$campo.'_ruta'}, $n->{$campo.'_mime'}, $n->{$campo.'_nombre'}];
    }

    private function pasos(Orden $o): array
    {
        $n = $o->ordenCompraNacional;
        $pagado = $n !== null && $o->saldoFabricante() <= 0 && ! $o->estaCancelada();
        $ultimoPago = $o->pagosFabricante->last();
        $nombres = User::whereIn('id', array_filter([$n?->emitida_por, $n?->propiedad_por, $n?->inventario_por, $n?->factura_exportacion_por]))->pluck('name', 'id');
        $paso = fn (int $i, bool $hecho, $fecha, ?int $por, ?string $detalle = null) => ['numero' => $i, 'nombre' => OrdenCompraNacional::PASOS[$i],
            'hecho' => $hecho, 'fecha' => $hecho ? $fecha?->toDateString() : null, 'por' => $hecho && $por ? ($nombres[$por] ?? null) : null, 'detalle' => $detalle];

        return [
            $paso(1, $n !== null, $n?->emitida_at, $n?->emitida_por, $n ? "{$n->codigo} · ".Formato::monto($n->monto) : null),
            $paso(2, $pagado, $ultimoPago?->fecha, null, 'Pagado '.Formato::monto($o->pagadoFabricante()).' de '.Formato::monto($o->totalFabricante())),
            $paso(3, $n?->propiedad_at !== null, $n?->propiedad_at, $n?->propiedad_por, $n?->factura_fabricante_numero ? "Factura del fabricante {$n->factura_fabricante_numero}" : null),
            $paso(4, $n?->inventario_at !== null, $n?->inventario_at, $n?->inventario_por),
            $paso(5, $n?->factura_exportacion_at !== null, $n?->factura_exportacion_at, $n?->factura_exportacion_por, $n?->factura_exportacion_numero),
        ];
    }

    private function archivo(Orden $o, UploadedFile $f, string $campo): array
    {
        return [
            "{$campo}_ruta" => $f->storeAs("ordenes/{$o->id}/trading", Str::uuid().'.'.strtolower($f->extension()), 'local'),
            "{$campo}_mime" => $f->getMimeType(),
            "{$campo}_nombre" => mb_substr($f->getClientOriginalName(), 0, 200),
        ];
    }

    private function nacional(User $user, Orden $o): OrdenCompraNacional
    {
        $this->exigir($user, $o);

        return $o->ordenCompraNacional ?? throw ValidationException::withMessages(['paso' => 'Emite primero la orden de compra nacional.']);
    }

    private function exigir(User $user, Orden $o): void
    {
        if ($user->empresa() !== null || ! $user->puede(self::MODULO, 'editar')) {
            throw new AccessDeniedHttpException('No tienes permiso para gestionar compras y trading.');
        }
        $o->exigirVigente('paso');
    }

    private function fallarSi(?string $error): void
    {
        if ($error !== null) {
            throw ValidationException::withMessages(['paso' => $error]);
        }
    }
}
