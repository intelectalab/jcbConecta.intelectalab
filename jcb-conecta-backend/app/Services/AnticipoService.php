<?php

namespace App\Services;

use App\Models\Anticipo;
use App\Models\Comprador;
use App\Models\Orden;
use App\Models\OrdenHito;
use App\Models\User;
use App\Support\Formato;
use App\Support\Operacion;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/** ADVANCE CONTROL: registro, verificación, confirmación, vínculo con una orden, reembolso y cierre. */
class AnticipoService
{
    public function __construct(
        private readonly SecuenciaService $secuencias,
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
    ) {}

    public function registrar(Comprador $c, array $d, UploadedFile $comprobante): Anticipo
    {
        $a = DB::transaction(function () use ($c, $d, $comprobante) {
            $sugerida = empty($d['orden_id']) ? null : $this->ordenLibre($c, (int) $d['orden_id']);
            // La secuencia queda bloqueada: dos registros a la vez no pasan con el mismo número de operación.
            $datos = ['codigo' => $this->siguienteCodigo(), 'comprador_id' => $c->id, 'orden_sugerida_id' => $sugerida?->id,
                'monto' => round((float) $d['monto'], 2), 'referencia' => $d['referencia'], 'referencia_clave' => Operacion::exigirNueva($d['referencia']),
                'fecha_pago' => $d['fecha_pago'] ?? today(), 'estado' => Anticipo::PENDIENTE,
                'comprobante_ruta' => $comprobante->storeAs("anticipos/{$c->id}", Str::uuid().'.'.strtolower($comprobante->extension()), 'local'),
                'comprobante_mime' => $comprobante->getMimeType(),
                'comprobante_nombre' => mb_substr($comprobante->getClientOriginalName(), 0, 200)];
            $a = Anticipo::create($datos);
            $this->bitacora->registrar("Registró el anticipo {$a->codigo} por ".Formato::monto($a->monto).($sugerida ? " para {$sugerida->codigo}" : ''), 'ADVANCE CONTROL', $a);

            return $a;
        });
        $this->notificaciones->aModulo('advance', "Anticipo {$a->codigo} por verificar", '/advance-control');

        return $a;
    }

    /** E6: la misma regla que al vincular: sin iniciar, sin anticipo y sin otro anticipo por verificar. */
    private function ordenLibre(Comprador $c, int $id): Orden
    {
        $o = Orden::where('comprador_id', $c->id)->lockForUpdate()->find($id)
            ?? throw ValidationException::withMessages(['orden_id' => 'La orden no existe.']);
        $ocupada = $o->cancelada_at || $o->hito_actual !== 0 || $o->anticipo()->exists()
            || Anticipo::where('orden_sugerida_id', $o->id)->whereIn('estado', [Anticipo::PENDIENTE, Anticipo::EN_VERIFICACION, Anticipo::CONFIRMADO])->exists();
        if ($ocupada) {
            throw ValidationException::withMessages(['orden_id' => "La orden {$o->codigo} ya tiene anticipo o ya inició; registra el pago sin orden o elige otra."]);
        }

        return $o;
    }

    /** Órdenes a las que se puede vincular el anticipo: del mismo comprador, sin anticipo y sin iniciar. */
    public function ordenesVinculables(Anticipo $a)
    {
        return Orden::where('comprador_id', $a->comprador_id)->vigentes()->where('hito_actual', 0)->whereDoesntHave('anticipo')->with('producto')->get();
    }

    /**
     * E52: la orden y el anticipo se bloquean y se leen de nuevo antes de decidir. Así un anticipo no habilita dos órdenes
     * ni se reembolsa mientras otra persona lo vincula. Orden de bloqueo: orden, luego anticipo (igual al cancelar).
     */
    public function ejecutar(Anticipo $a, string $accion, ?int $ordenId, User $user, ?string $motivo = null): Anticipo
    {
        [$origen, $destino] = Anticipo::ACCIONES[$accion];

        $a = DB::transaction(function () use ($a, $accion, $origen, $destino, $ordenId, $user, $motivo) {
            $orden = $accion === 'vincular' ? Orden::whereKey($ordenId)->lockForUpdate()->first() : null;
            $a = Anticipo::whereKey($a->id)->lockForUpdate()->firstOrFail();
            if (! in_array($a->estado, (array) $origen, true)) {
                throw ValidationException::withMessages(['accion' => "El anticipo está «{$a->estado}»."]);
            }
            if ($error = $a->motivoNoPuede($accion, $user)) {
                throw new AccessDeniedHttpException($error);
            }
            // Solo el Administrador llega aquí habiendo verificado él mismo.
            $misma = in_array($accion, ['confirmar', 'vincular'], true) && $a->verificado_por === $user->id ? '. Verificó y habilitó la misma persona' : '';

            if ($accion === 'vincular') {
                $orden = $orden && $this->ordenesVinculables($a)->contains('id', $orden->id) ? $orden
                    : throw ValidationException::withMessages(['orden_id' => 'Solo se vincula a una orden del mismo comprador, sin anticipo y sin iniciar.']);
                // E12: el anticipo debe cubrir lo que pide la condición de pago; si no, la producción no se habilita.
                if (! $a->cubre($orden)) {
                    throw ValidationException::withMessages(['orden_id' => 'El anticipo ('.Formato::monto($a->monto).") no cubre lo que pide la condición de pago de {$orden->codigo} (".Formato::monto($orden->anticipoSugerido()).').']);
                }
                $a->update(['estado' => $destino, 'orden_id' => $orden->id, 'vinculado_por' => $user->id, 'vinculado_at' => now()]);
                // Hito 1 "Anticipo confirmado": lo registra JCB al comprometer el anticipo.
                OrdenHito::where('orden_id', $orden->id)->where('numero', 1)->update(['fecha_real' => now(), 'registrado_por' => $user->id]);
                $orden->update(['hito_actual' => 1]);
                $this->bitacora->registrar("ADVANCE CONTROL · {$a->codigo} comprometido a {$orden->codigo}{$misma}", 'ADVANCE CONTROL', $a);
            } else {
                $a->update(['estado' => $destino] + match ($accion) {
                    'verificar' => ['verificado_por' => $user->id, 'verificado_at' => now()],
                    'confirmar' => ['confirmado_por' => $user->id, 'confirmado_at' => now()],
                    'observar' => ['motivo_observacion' => $motivo],
                    default => [],
                });
                $this->bitacora->registrar("ADVANCE CONTROL · {$a->codigo} → {$destino}".($accion === 'observar' ? " ({$motivo})" : '').$misma, 'ADVANCE CONTROL', $a);
            }

            return $a;
        });

        if ($accion === 'vincular') {
            $o = $a->orden;
            $this->notificaciones->enviar($o->fabricante->usuarios()->get(), 'avance_orden', "{$o->codigo}: Anticipo confirmado. Puedes iniciar la producción cuando ambas partes acepten los términos.", "/mis-ordenes/{$o->id}");
        }
        if ($accion === 'verificar') {
            $this->notificaciones->aModulo('advance', "Anticipo {$a->codigo} verificado: falta confirmarlo", '/advance-control');
        }
        $texto = $accion === 'observar'
            ? "Corrige tu pago {$a->codigo}: {$motivo} Regístralo de nuevo con el dato corregido."
            : "Tu anticipo {$a->codigo} ahora está: {$a->estado}";
        $this->notificaciones->enviar($a->comprador->usuarios()->get(), 'anticipo_confirmado', $texto, '/mis-anticipos');

        return $a;
    }

    private function siguienteCodigo(): string
    {
        return 'AN-'.str_pad((string) $this->secuencias->siguiente('AN'), 4, '0', STR_PAD_LEFT);
    }

    public function puedeVerComprobante(User $user, Anticipo $a): bool
    {
        $e = $user->empresa();

        return $e instanceof Comprador ? $a->comprador_id === $e->id : ($user->puedeUsarModulo('advance') || $user->puedeUsarModulo('ordenes'));
    }
}
