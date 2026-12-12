<?php

namespace App\Services;

use App\Models\Cobro;
use App\Models\Comprador;
use App\Models\Cupon;
use App\Models\Fabricante;
use App\Models\TipoCambio;
use App\Models\User;
use App\Support\Formato;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Cobros por transferencia con voucher (F2-5, D-6), comunes a la membresía y a la publicidad.
 * Montos en US$ sin impuesto (regla 7). En soles se usa el último tipo de cambio registrado (P-44, D-8).
 */
class CobroService
{
    public function __construct(
        private readonly SecuenciaService $secuencias,
        private readonly BitacoraService $bitacora,
    ) {}

    /** Cupón válido para la empresa (D-9) o error con el motivo. */
    public function cupon(Comprador|Fabricante $empresa, string $codigo): Cupon
    {
        $error = fn (string $m) => throw ValidationException::withMessages(['cupon' => $m]);
        $c = Cupon::where('codigo', mb_strtoupper(trim($codigo)))->first();
        if (! $c || ! $c->activo) {
            $error('El cupón no existe o no está activo.');
        }
        if (($c->desde && $c->desde->gt(today())) || ($c->hasta && $c->hasta->lt(today()))) {
            $error('El cupón no está vigente.');
        }
        if ($c->aplica_a !== 'ambos' && $c->aplica_a !== $empresa->tipoEmpresa()) {
            $error('El cupón no aplica a tu tipo de cuenta.');
        }
        $usado = $c->usos()->where('empresa_type', $empresa->getMorphClass())->where('empresa_id', $empresa->id)->exists();
        if ($usado && ! $c->todos_los_cobros) {
            $error('Ya usaste este cupón.');
        }
        if (! $usado && $c->usos_maximos !== null && $c->empresasQueLoUsaron() >= $c->usos_maximos) {
            $error('El cupón ya alcanzó su número de usos.');
        }

        return $c;
    }

    /** Montos del pago: precio, descuento del cupón, monto en US$ y, si es en soles, el tipo de cambio y el monto en soles. */
    public function calcular(float $precio, ?Cupon $cupon, string $moneda): array
    {
        $precio = round($precio, 2);
        $descuento = $cupon ? round($precio * (float) $cupon->porcentaje / 100, 2) : 0.0;
        $monto = round($precio - $descuento, 2);
        $tipo = null;
        $montoMoneda = $monto;
        if ($moneda === 'PEN') {
            $tc = TipoCambio::vigente() ?? throw ValidationException::withMessages(['moneda' => 'Por ahora solo se puede pagar en dólares.']);
            $tipo = (float) $tc->valor;
            $montoMoneda = round($monto * $tipo, 2);
        }

        return ['precio' => $precio, 'descuento' => $descuento, 'monto' => $monto, 'moneda' => $moneda, 'tipo_cambio' => $tipo,
            'monto_moneda' => $montoMoneda, 'cupon' => $cupon ? ['codigo' => $cupon->codigo, 'porcentaje' => (float) $cupon->porcentaje,
                'descripcion' => $cupon->descripcion] : null];
    }

    /** Registra el cobro Pendiente con su voucher. $datos trae concepto, montos y, si es membresía, plan y meses. */
    public function crear(Comprador|Fabricante $empresa, array $datos, array $pago, UploadedFile $comprobante, User $user): Cobro
    {
        return Cobro::create($datos + [
            'codigo' => $this->secuencias->cobro(),
            'empresa_type' => $empresa->getMorphClass(), 'empresa_id' => $empresa->id,
            'medio' => 'transferencia', 'estado' => Cobro::PENDIENTE,
            'referencia' => $pago['referencia'], 'fecha_pago' => $pago['fecha_pago'] ?? today(),
            'comprobante_ruta' => $comprobante->storeAs("cobros/{$empresa->getMorphClass()}-{$empresa->id}", Str::uuid().'.'.strtolower($comprobante->extension()), 'local'),
            'comprobante_mime' => $comprobante->getMimeType(),
            'comprobante_nombre' => mb_substr($comprobante->getClientOriginalName(), 0, 200),
            'solicitado_por' => $user->id,
        ]);
    }

    public function asegurarPendiente(Cobro $c): void
    {
        if ($c->estado !== Cobro::PENDIENTE) {
            throw ValidationException::withMessages(['cobro' => "El cobro {$c->codigo} ya fue resuelto."]);
        }
    }

    public function resolver(Cobro $c, string $estado, ?string $nota, User $actor, array $extra = []): void
    {
        $c->update(['estado' => $estado, 'nota' => $nota, 'resuelto_por' => $actor->id, 'resuelto_at' => now()] + $extra);
    }

    /** La empresa anula su cobro mientras está Pendiente: libera el cupón (D-9). */
    public function anular(Cobro $c, User $user): void
    {
        $this->asegurarPendiente($c);
        $this->resolver($c, Cobro::ANULADO, 'Anulado por la empresa', $user);
        $this->bitacora->registrar("Anuló el cobro {$c->codigo}", $c->concepto === Cobro::MEMBRESIA ? 'Membresías' : 'Publicidad', $c);
    }

    /** Ve el voucher la empresa dueña o JCB con acceso a Membresías (o a Publicidad, si es de publicidad). */
    public function puedeVer(User $user, Cobro $c): bool
    {
        $e = $user->empresa();
        if ($e) {
            return $c->empresa_type === $e->getMorphClass() && $c->empresa_id === $e->id;
        }

        return $user->puedeUsarModulo($c->concepto === Cobro::MEMBRESIA ? 'membresias' : 'publicidad');
    }

    /** Datos del cobro para las pantallas. */
    public function presentar(Cobro $c): array
    {
        $empresa = $c->empresa;

        return [
            'id' => $c->id, 'codigo' => $c->codigo, 'concepto' => $c->concepto,
            'empresa' => $empresa?->razon_social, 'tipo' => $c->empresa_type === 'comprador' ? 'Comprador' : 'Fabricante',
            'plan' => $c->plan?->nombre, 'plan_actual' => $c->planActual?->nombre, 'meses' => $c->meses,
            'precio' => (float) $c->precio, 'descuento' => (float) $c->descuento, 'monto' => (float) $c->monto,
            'cupon' => $c->cupon?->codigo, 'moneda' => $c->moneda, 'tipo_cambio' => $c->tipo_cambio !== null ? (float) $c->tipo_cambio : null,
            'monto_moneda' => (float) $c->monto_moneda, 'medio' => $c->medio, 'estado' => $c->estado,
            'referencia' => $c->referencia, 'fecha_pago' => $c->fecha_pago?->toDateString(), 'comprobante' => $c->comprobante_ruta !== null,
            'nota' => $c->nota, 'vigente_desde' => $c->vigente_desde?->toDateString(), 'vigente_hasta' => $c->vigente_hasta?->toDateString(),
            'fecha' => $c->created_at, 'resuelto_at' => $c->resuelto_at, 'resuelto_por' => $c->resueltoPor?->name,
        ];
    }

    /** Texto del monto: «US$ 49.00» o «S/ 183.75 (US$ 49.00)». */
    public static function textoMonto(Cobro $c): string
    {
        return $c->moneda === 'PEN' ? 'S/ '.number_format((float) $c->monto_moneda, 2).' ('.Formato::monto($c->monto).')' : Formato::monto($c->monto);
    }
}
