<?php

namespace App\Services;

use App\Models\Anticipo;
use App\Models\Caso;
use App\Models\Comprador;
use App\Models\Fabricante;
use App\Models\Orden;
use App\Models\SolicitudPagoFabricante;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Eliminar la cuenta de un comprador o fabricante (P-79, requisito de las tiendas).
 *
 * - No se elimina si la empresa tiene trabajo pendiente: órdenes en curso, anticipos con dinero,
 *   pagos por cobrar o reclamos abiertos.
 * - Sin pendientes, la empresa y sus usuarios quedan con borrado lógico: no pueden ingresar y se
 *   cierran todas sus sesiones, pero se conservan las órdenes, pagos, expedientes y conversaciones.
 */
class EliminarCuentaService
{
    /** Anticipos que todavía tienen dinero del comprador sin aplicar ni devolver. */
    private const ANTICIPOS_PENDIENTES = [Anticipo::PENDIENTE, Anticipo::EN_VERIFICACION, Anticipo::CONFIRMADO, Anticipo::COMPROMETIDO];

    public function __construct(
        private readonly BitacoraService $bitacora,
        private readonly SesionService $sesiones,
    ) {}

    /**
     * Lo que impide eliminar la cuenta.
     *
     * @return list<array{clave: string, cantidad: int, texto: string}>
     */
    public function pendientes(User $user): array
    {
        $empresa = $user->empresa();
        if (! $empresa) {
            return [];
        }
        $esComprador = $empresa instanceof Comprador;
        $llave = $esComprador ? 'comprador_id' : 'fabricante_id';

        // Orden en curso: no cancelada y sin entregar, o entregada con saldo por pagar (comprador).
        $ordenes = Orden::vigentes()->where($llave, $empresa->id)
            ->when(! $esComprador, fn ($q) => $q->where('hito_actual', '<', 6))->with('anticipo')->get()
            ->filter(fn (Orden $o) => $o->hito_actual < 6 || ($esComprador && $o->pendienteComprador() > 0))->count();

        $casos = Caso::where($llave, $empresa->id)->whereIn('estado', Caso::EN_CURSO)->count();
        $lista = [
            $this->pendiente('ordenes', $ordenes, 'orden en curso', 'órdenes en curso'),
            $this->pendiente('reclamos', $casos, 'reclamo, devolución o cancelación abierto', 'reclamos, devoluciones o cancelaciones abiertos'),
            $esComprador
                ? $this->pendiente('anticipos', Anticipo::where('comprador_id', $empresa->id)->whereIn('estado', self::ANTICIPOS_PENDIENTES)->count(),
                    'anticipo sin aplicar ni devolver', 'anticipos sin aplicar ni devolver')
                : $this->pendiente('pagos', SolicitudPagoFabricante::whereIn('estado', SolicitudPagoFabricante::PENDIENTES)
                    ->whereHas('orden', fn ($q) => $q->where('fabricante_id', $empresa->id))->count(), 'pago por cobrar', 'pagos por cobrar'),
        ];

        return array_values(array_filter($lista, fn ($p) => $p['cantidad'] > 0));
    }

    /** @return array{clave: string, cantidad: int, texto: string} */
    private function pendiente(string $clave, int $cantidad, string $uno, string $varios): array
    {
        return ['clave' => $clave, 'cantidad' => $cantidad, 'texto' => $cantidad === 1 ? $uno : $varios];
    }

    /** Da de baja la empresa y sus usuarios (borrado lógico) y cierra todas sus sesiones. */
    public function eliminar(User $user): void
    {
        $empresa = $user->empresa();
        DB::transaction(function () use ($user, $empresa) {
            $usuarios = $empresa ? $empresa->usuarios()->get() : collect([$user]);
            $tipo = $empresa instanceof Fabricante ? 'Fabricante' : 'Comprador';
            // La bitácora se registra antes, mientras el usuario todavía existe.
            $this->bitacora->registrar('Eliminó su cuenta'.($empresa ? " ({$tipo} {$empresa->razon_social})" : ''), 'Mi cuenta', $user);
            foreach ($usuarios as $u) {
                $this->sesiones->cerrarTodas($u);
            }
            // La empresa arrastra a sus usuarios, documentos y direcciones o evaluaciones (borrado en cascada).
            $empresa ? $empresa->delete() : $user->delete();
        });
    }
}
