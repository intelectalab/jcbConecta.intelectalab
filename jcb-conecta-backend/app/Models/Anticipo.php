<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\RegistraAutor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Anticipo (ADVANCE CONTROL). Un anticipo se compromete a una sola orden. */
class Anticipo extends Model
{
    use BorradoLogicoEnCascada, RegistraAutor;

    /** Catálogo único de estados (prototipo). */
    public const PENDIENTE = 'Pendiente';

    public const EN_VERIFICACION = 'En verificación';

    /** D-31: JCB pidió corregir el pago. Libera su número de operación y su orden para registrarlo de nuevo. */
    public const OBSERVADO = 'Observado';

    public const CONFIRMADO = 'Confirmado';

    public const COMPROMETIDO = 'Comprometido';

    public const APLICADO = 'Aplicado';

    public const REEMBOLSADO = 'Reembolsado';

    public const CERRADO = 'Cerrado';

    public const ESTADOS = [self::PENDIENTE, self::EN_VERIFICACION, self::OBSERVADO, self::CONFIRMADO, self::COMPROMETIDO, self::APLICADO, self::REEMBOLSADO, self::CERRADO];

    /**
     * Acciones de JCB: acción => [estados de origen, estado destino, etiqueta].
     * "Aplicado" no es manual: lo pone la orden al llegar a "Entregado al comprador" (P-07).
     */
    public const ACCIONES = [
        'verificar' => [self::PENDIENTE, self::EN_VERIFICACION, 'Verificar pago'],
        'confirmar' => [self::EN_VERIFICACION, self::CONFIRMADO, 'Confirmar'],
        'observar' => [[self::PENDIENTE, self::EN_VERIFICACION], self::OBSERVADO, 'Pedir corrección'],
        'vincular' => [self::CONFIRMADO, self::COMPROMETIDO, 'Vincular a orden'],
        'reembolsar' => [self::CONFIRMADO, self::REEMBOLSADO, 'Reembolsar'],
        'cerrar_aplicado' => [self::APLICADO, self::CERRADO, 'Cerrar'],
        'cerrar_reembolsado' => [self::REEMBOLSADO, self::CERRADO, 'Cerrar'],
    ];

    /** P-47, D-31: acciones que exigen el nivel «Aprobar» en ADVANCE CONTROL (Gerencia). Verificar es de quien tiene «Editar» (Finanzas). */
    public const ACCIONES_APROBAR = ['confirmar', 'vincular', 'reembolsar'];

    /** Estados que cuentan como dinero recibido y válido (estado de cuenta, cobertura). */
    public const VALIDOS = [self::CONFIRMADO, self::COMPROMETIDO, self::APLICADO];

    protected $table = 'anticipos';

    protected $fillable = ['codigo', 'comprador_id', 'orden_id', 'orden_sugerida_id', 'monto', 'monto_reembolsado', 'moneda', 'referencia', 'referencia_clave', 'fecha_pago',
        'comprobante_ruta', 'comprobante_mime', 'comprobante_nombre', 'estado', 'motivo_observacion',
        'verificado_por', 'verificado_at', 'confirmado_por', 'confirmado_at', 'vinculado_por', 'vinculado_at'];

    protected function casts(): array
    {
        return ['monto' => 'decimal:2', 'monto_reembolsado' => 'decimal:2', 'fecha_pago' => 'date',
            'verificado_at' => 'datetime', 'confirmado_at' => 'datetime', 'vinculado_at' => 'datetime'];
    }

    /** E12: el anticipo cubre lo que pide la condición de pago de la orden (con tolerancia de medio centavo). */
    public function cubre(Orden $o): bool
    {
        return (float) $this->monto + 0.005 >= $o->anticipoSugerido();
    }

    public function comprador(): BelongsTo
    {
        return $this->belongsTo(Comprador::class);
    }

    public function orden(): BelongsTo
    {
        return $this->belongsTo(Orden::class);
    }

    public function ordenSugerida(): BelongsTo
    {
        return $this->belongsTo(Orden::class, 'orden_sugerida_id');
    }

    /** Acciones que este usuario puede hacer en el estado actual: [clave => etiqueta]. */
    public function accionesDisponibles(User $user): array
    {
        return collect(self::ACCIONES)->filter(fn ($a, $clave) => in_array($this->estado, (array) $a[0], true) && $this->motivoNoPuede($clave, $user) === null)
            ->map(fn ($a) => $a[2])->all();
    }

    /**
     * D-31: por qué este usuario no puede hacer la acción (null si puede). Finanzas verifica y Gerencia confirma y vincula:
     * nunca la misma persona. El Administrador puede hacer ambas y la bitácora lo señala.
     */
    public function motivoNoPuede(string $accion, User $user): ?string
    {
        if ($user->esAdministrador()) {
            return null;
        }
        $aprueba = $user->puede('advance', 'aprobar');

        return match (true) {
            in_array($accion, self::ACCIONES_APROBAR, true) && ! $aprueba => 'Confirmar, vincular o reembolsar un anticipo requiere el nivel «Aprobar» en ADVANCE CONTROL.',
            $accion === 'verificar' && $aprueba => 'El pago lo verifica Finanzas; tú lo confirmas después.',
            ! $user->puede('advance', 'editar') => 'Tu nivel en ADVANCE CONTROL es solo de consulta.',
            in_array($accion, ['confirmar', 'vincular'], true) && $this->verificado_por === $user->id => 'Verificaste este pago: debe confirmarlo y vincularlo otra persona.',
            default => null,
        };
    }

    /**
     * E60: dinero del comprador que JCB recibió y conserva. Un anticipo aplicado sigue contando después de cerrarlo;
     * uno devuelto, no.
     */
    public function recibido(): bool
    {
        return in_array($this->estado, self::VALIDOS, true)
            || ($this->estado === self::CERRADO && $this->orden_id !== null && $this->monto_reembolsado === null);
    }

    public function verificador(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verificado_por');
    }

    public function confirmador(): BelongsTo
    {
        return $this->belongsTo(User::class, 'confirmado_por');
    }

    /** No se borra si ya está comprometido o aplicado a una orden (documento cerrado). */
    public function motivoNoBorrable(): ?string
    {
        return $this->orden_id ? 'El anticipo está vinculado a una orden.' : null;
    }
}
