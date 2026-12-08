<?php

namespace App\Services;

use App\Models\Anticipo;
use App\Models\Comprador;
use App\Models\Orden;
use App\Models\OrdenHito;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** ADVANCE CONTROL: registro, verificación, confirmación, vínculo con una orden, reembolso y cierre. */
class AnticipoService
{
    public function __construct(
        private readonly SecuenciaService $secuencias,
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
    ) {}

    public function registrar(Comprador $c, array $d, ?UploadedFile $comprobante): Anticipo
    {
        $sugerida = null;
        if (! empty($d['orden_id'])) {
            $sugerida = Orden::where('comprador_id', $c->id)->find($d['orden_id'])
                ?? throw ValidationException::withMessages(['orden_id' => 'La orden no existe.']);
            // E6: la misma regla que al vincular: sin iniciar, sin anticipo y sin otro anticipo por verificar.
            $ocupada = $sugerida->cancelada_at || $sugerida->hito_actual !== 0 || $sugerida->anticipo()->exists()
                || Anticipo::where('orden_sugerida_id', $sugerida->id)->whereIn('estado', [Anticipo::PENDIENTE, Anticipo::EN_VERIFICACION, Anticipo::CONFIRMADO])->exists();
            if ($ocupada) {
                throw ValidationException::withMessages(['orden_id' => "La orden {$sugerida->codigo} ya tiene anticipo o ya inició; registra el pago sin orden o elige otra."]);
            }
        }
        $a = DB::transaction(function () use ($c, $d, $comprobante, $sugerida) {
            $datos = ['codigo' => $this->siguienteCodigo(), 'comprador_id' => $c->id, 'orden_sugerida_id' => $sugerida?->id,
                'monto' => round((float) $d['monto'], 2), 'referencia' => $d['referencia'], 'fecha_pago' => $d['fecha_pago'] ?? today(),
                'estado' => Anticipo::PENDIENTE];
            if ($comprobante) {
                $datos += [
                    'comprobante_ruta' => $comprobante->storeAs("anticipos/{$c->id}", Str::uuid().'.'.strtolower($comprobante->extension()), 'local'),
                    'comprobante_mime' => $comprobante->getMimeType(),
                    'comprobante_nombre' => mb_substr($comprobante->getClientOriginalName(), 0, 200),
                ];
            }
            $a = Anticipo::create($datos);
            $this->bitacora->registrar("Registró el anticipo {$a->codigo} por ".\App\Support\Formato::monto($a->monto).($sugerida ? " para {$sugerida->codigo}" : ''), 'ADVANCE CONTROL', $a);

            return $a;
        });
        $this->notificaciones->aModulo('advance', "Anticipo {$a->codigo} por verificar", '/advance-control');

        return $a;
    }

    /** Órdenes a las que se puede vincular el anticipo: del mismo comprador, sin anticipo y sin iniciar. */
    public function ordenesVinculables(Anticipo $a)
    {
        return Orden::where('comprador_id', $a->comprador_id)->vigentes()->where('hito_actual', 0)->whereDoesntHave('anticipo')->with('producto')->get();
    }

    public function ejecutar(Anticipo $a, string $accion, ?int $ordenId): Anticipo
    {
        [$origen, $destino] = Anticipo::ACCIONES[$accion];
        if ($a->estado !== $origen) {
            throw ValidationException::withMessages(['accion' => "El anticipo está «{$a->estado}»."]);
        }

        DB::transaction(function () use ($a, $accion, $destino, $ordenId) {
            if ($accion === 'vincular') {
                $orden = $this->ordenesVinculables($a)->firstWhere('id', $ordenId)
                    ?? throw ValidationException::withMessages(['orden_id' => 'Solo se vincula a una orden del mismo comprador, sin anticipo y sin iniciar.']);
                // E12: el anticipo debe cubrir lo que pide la condición de pago; si no, la producción no se habilita.
                if (! $a->cubre($orden)) {
                    throw ValidationException::withMessages(['orden_id' => 'El anticipo ('.\App\Support\Formato::monto($a->monto).") no cubre lo que pide la condición de pago de {$orden->codigo} (".\App\Support\Formato::monto($orden->anticipoSugerido()).').']);
                }
                $a->update(['estado' => $destino, 'orden_id' => $orden->id]);
                // Hito 1 "Anticipo confirmado": lo registra JCB al comprometer el anticipo.
                OrdenHito::where('orden_id', $orden->id)->where('numero', 1)->update(['fecha_real' => now(), 'registrado_por' => auth()->id()]);
                $orden->update(['hito_actual' => 1]);
                $this->bitacora->registrar("ADVANCE CONTROL · {$a->codigo} comprometido a {$orden->codigo}", 'ADVANCE CONTROL', $a);
                $this->notificaciones->enviar($orden->fabricante->usuarios()->get(), 'avance_orden', "{$orden->codigo}: Anticipo confirmado. Puedes iniciar la producción cuando ambas partes acepten los términos.", "/mis-ordenes/{$orden->id}");
            } else {
                $a->update(['estado' => $destino]);
                $this->bitacora->registrar("ADVANCE CONTROL · {$a->codigo} → {$destino}", 'ADVANCE CONTROL', $a);
            }
        });
        $this->notificaciones->enviar($a->comprador->usuarios()->get(), 'anticipo_confirmado', "Tu anticipo {$a->codigo} ahora está: {$a->estado}", '/mis-anticipos');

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
