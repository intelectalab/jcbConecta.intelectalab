<?php

namespace App\Services;

use App\Models\Anticipo;
use App\Models\Caso;
use App\Models\CasoMensaje;
use App\Models\Comprador;
use App\Models\Fabricante;
use App\Models\Orden;
use App\Models\Rol;
use App\Models\User;
use App\Support\DiasHabiles;
use App\Support\Formato;
use App\Support\Reglas;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * Casos de postventa (P-57, P-58): reclamos, devoluciones y cancelaciones.
 *  - El comprador abre los tres tipos; el fabricante solo reclamos; JCB abre reclamos en nombre de una parte.
 *  - Reclamo: en cualquier momento antes de la entrega y hasta N horas después (plazo congelado en la orden).
 *  - Devolución: desde el despacho (hito 4) y, si ya se entregó, dentro del mismo plazo.
 *  - Cancelación: antes del despacho. Con producción iniciada necesita que el fabricante acepte.
 *    JCB la aprueba con nivel «Aprobar»: la orden queda cancelada y el anticipo se reembolsa
 *    (completo antes de la producción; con producción, menos lo pagado al taller).
 *  - El plazo de respuesta se cuenta en días hábiles (P-60).
 */
class CasoService
{
    /** Módulos internos que ven todos los casos. */
    public const MODULOS_INTERNOS = ['casos', 'ordenes'];

    public function __construct(
        private readonly SecuenciaService $secuencias,
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
        private readonly FiltroContactoService $filtro,
        private readonly OrdenService $ordenes,
        private readonly PagoFabricanteService $pagos,
    ) {}

    /**
     * Casos que el usuario puede ver. JCB ve todos. El comprador ve los de sus órdenes (salvo los que abrió el fabricante,
     * que son entre el fabricante y JCB). El fabricante ve los de sus órdenes.
     */
    public function visiblesPara(User $user): Builder
    {
        $q = Caso::query()->with(['orden:id,codigo,hito_actual,cancelada_at', 'comprador:id,razon_social', 'fabricante:id,razon_social', 'area:id,nombre']);
        $e = $user->empresa();

        return match (true) {
            $e instanceof Comprador => $q->where('comprador_id', $e->id)->where('abierto_por', '!=', 'fabricante'),
            $e instanceof Fabricante => $q->where('fabricante_id', $e->id),
            collect(self::MODULOS_INTERNOS)->contains(fn ($m) => $user->puedeUsarModulo($m)) => $q,
            default => $q->whereRaw('1 = 0'),
        };
    }

    public function propio(User $user, int $id): Caso
    {
        return $this->visiblesPara($user)->find($id) ?? throw new NotFoundHttpException('El caso no existe.');
    }

    /** Tipos de caso que el usuario puede abrir hoy sobre la orden, con el motivo si no puede. */
    public function tiposDisponibles(Orden $o, User $user): array
    {
        $parte = $this->ordenes->parte($user);
        $permitido = $this->puedeAbrir($user, $parte);

        return collect(Caso::TIPOS)->mapWithKeys(fn ($t) => [$t => $this->motivoNoAbrir($o, $t, $parte, $permitido)])->all();
    }

    private function puedeAbrir(User $user, ?string $parte): bool
    {
        return $parte !== null || $user->puede('casos', 'editar') || $user->puede('ordenes', 'editar');
    }

    private function motivoNoAbrir(Orden $o, string $tipo, ?string $parte, bool $permitido): ?string
    {
        if (! $permitido) {
            return 'No tienes permiso para abrir casos.';
        }
        if ($parte !== 'comprador' && $tipo !== Caso::RECLAMO) {
            return $parte === 'fabricante' ? 'El fabricante solo puede abrir reclamos.' : 'Las devoluciones y cancelaciones las solicita el comprador.';
        }
        if ($o->cancelada_at && $tipo !== Caso::RECLAMO) {
            return 'La orden está cancelada.';
        }
        $vencido = function () use ($o): ?string {
            $entrega = $o->hito_actual === 6 ? $o->hitos->firstWhere('numero', 6)?->fecha_real : null;
            $horas = $o->horasIncidencia();

            return $entrega && $entrega->lt(now()->subHours($horas)) ? "El plazo de {$horas} horas desde la entrega ya venció." : null;
        };

        return match ($tipo) {
            Caso::RECLAMO => $parte === 'comprador' ? $vencido() : null,
            Caso::DEVOLUCION => $o->hito_actual < 4 ? 'La devolución se solicita desde el despacho; antes, solicita la cancelación.' : $vencido(),
            Caso::CANCELACION => match (true) {
                $o->hito_actual >= 4 => 'La orden ya se despachó: no se cancela; solicita una devolución.',
                $o->casos->contains(fn (Caso $c) => $c->tipo === Caso::CANCELACION && $c->enCurso()) => 'Ya hay una solicitud de cancelación en curso.',
                default => null,
            },
        };
    }

    /** $extra (D-27): asunto, prioridad y cantidad afectada. */
    public function abrir(Orden $o, string $tipo, string $motivo, ?UploadedFile $evidencia, User $user, array $extra = []): Caso
    {
        $parte = $this->ordenes->parte($user);
        if ($error = $this->motivoNoAbrir($o, $tipo, $parte, $this->puedeAbrir($user, $parte))) {
            throw ValidationException::withMessages(['tipo' => $error]);
        }
        $this->filtro->exigirSinContacto(['motivo' => $motivo]);
        $parte ??= 'jcb';

        $caso = DB::transaction(function () use ($o, $tipo, $motivo, $evidencia, $user, $parte, $extra) {
            $caso = Caso::create(array_filter($extra) + [
                'codigo' => $this->secuencias->caso(),
                'tipo' => $tipo, 'orden_id' => $o->id, 'comprador_id' => $o->comprador_id, 'fabricante_id' => $o->fabricante_id,
                'abierto_por' => $parte, 'user_id' => $user->id, 'motivo' => $motivo,
                'area_rol_id' => Rol::where('clave', Caso::AREA[$tipo])->value('id'),
                'plazo_at' => DiasHabiles::sumar(now(), (int) Reglas::valor(Caso::PLAZO[$tipo]))->toDateString(),
                'estado' => Caso::ABIERTO,
            ]);
            if ($evidencia) {
                $this->guardarMensaje($caso, 'Evidencia adjunta.', $evidencia, $user, $parte);
            }
            $this->bitacora->registrar("Abrió el caso {$caso->codigo} ({$tipo}) en {$o->codigo}", 'Reclamos y casos', $caso);

            return $caso;
        });

        $texto = "{$tipo} {$caso->codigo} en {$o->codigo}".(($extra['prioridad'] ?? null) === 'Alta' ? ' (prioridad alta)' : '');
        $this->notificaciones->aModulo('casos', "Nuevo caso: {$texto}", "/casos/{$caso->id}");
        $this->avisarPartes($caso, "Nuevo caso: {$texto}", $user);

        return $caso;
    }

    /**
     * F2-3 (P-53): reclamo que abre JCB cuando la inspección de la recepción tiene observaciones.
     * Lo registra el sistema en nombre de quien inspeccionó, sin pedir permiso de casos. Se llama dentro de la transacción.
     */
    public function abrirPorInspeccion(Orden $o, string $motivo, User $user): Caso
    {
        $caso = Caso::create([
            'codigo' => $this->secuencias->caso(), 'tipo' => Caso::RECLAMO, 'orden_id' => $o->id, 'comprador_id' => $o->comprador_id,
            'fabricante_id' => $o->fabricante_id, 'abierto_por' => 'jcb', 'user_id' => $user->id, 'motivo' => $motivo, 'asunto' => Caso::ASUNTOS[0],
            'area_rol_id' => Rol::where('clave', Caso::AREA[Caso::RECLAMO])->value('id'),
            'plazo_at' => DiasHabiles::sumar(now(), (int) Reglas::valor(Caso::PLAZO[Caso::RECLAMO]))->toDateString(),
            'estado' => Caso::ABIERTO,
        ]);
        $this->bitacora->registrar("Abrió el caso {$caso->codigo} (Reclamo) por la inspección de {$o->codigo}", 'Reclamos y casos', $caso);
        $texto = "Reclamo {$caso->codigo} en {$o->codigo} por la inspección de la recepción";
        $this->notificaciones->aModulo('casos', "Nuevo caso: {$texto}", "/casos/{$caso->id}");
        $this->avisarPartes($caso, "Nuevo caso: {$texto}", $user);

        return $caso;
    }

    /** Mensaje de una parte o de JCB. Se aplica el filtro de contacto, como en el chat. */
    public function responder(Caso $caso, string $texto, ?UploadedFile $adjunto, User $user): CasoMensaje
    {
        $parte = $this->ordenes->parte($user) ?? 'jcb';
        if ($parte === 'jcb' && ! $user->puede('casos', 'editar')) {
            throw new AccessDeniedHttpException('Tu nivel en Reclamos y casos es solo de consulta.');
        }
        if (! $caso->enCurso()) {
            throw ValidationException::withMessages(['texto' => "El caso está «{$caso->estado}»."]);
        }
        $this->filtro->exigirSinContacto(['texto' => $texto]);
        $m = $this->guardarMensaje($caso, $texto, $adjunto, $user, $parte);
        $this->bitacora->registrar("Mensaje en el caso {$caso->codigo}", 'Reclamos y casos', $caso);
        if ($parte !== 'jcb') {
            $this->notificaciones->aModulo('casos', "Mensaje nuevo en {$caso->codigo}", "/casos/{$caso->id}");
        }
        $this->avisarPartes($caso, "Mensaje nuevo en el caso {$caso->codigo}", $user);

        return $m;
    }

    /** JCB toma el caso: pasa a «En análisis» y, si se indica, cambia el área responsable. */
    public function analizar(Caso $caso, ?int $areaId, User $user): void
    {
        $this->exigirJcb($user, 'editar');
        if (! $caso->enCurso()) {
            throw ValidationException::withMessages(['estado' => "El caso está «{$caso->estado}»."]);
        }
        $caso->update(['estado' => Caso::EN_ANALISIS] + ($areaId ? ['area_rol_id' => $areaId] : []));
        $this->bitacora->registrar("Caso {$caso->codigo} en análisis (área: {$caso->fresh()->area?->nombre})", 'Reclamos y casos', $caso);
        $this->avisarPartes($caso, "JCB está analizando el caso {$caso->codigo}", $user);
    }

    /** Cierra un reclamo o una devolución con la respuesta de JCB. Las cancelaciones se aprueban o rechazan aparte. */
    public function cerrar(Caso $caso, string $estado, string $resolucion, User $user): void
    {
        $this->exigirJcb($user, 'editar');
        if ($caso->tipo === Caso::CANCELACION) {
            throw ValidationException::withMessages(['estado' => 'La cancelación se aprueba o se rechaza con el nivel «Aprobar».']);
        }
        $this->finalizar($caso, $estado, $resolucion, $user);
    }

    /** P-58: el fabricante acepta o no la cancelación cuando la producción ya se inició. */
    public function responderCancelacion(Caso $caso, bool $acepta, ?string $comentario, User $user): void
    {
        if ($this->ordenes->parte($user) !== 'fabricante' || $caso->tipo !== Caso::CANCELACION || ! $caso->enCurso()) {
            throw ValidationException::withMessages(['acepta' => 'No se puede responder esta solicitud.']);
        }
        if (! $caso->requiereFabricante()) {
            throw ValidationException::withMessages(['acepta' => 'La producción no se inició: la cancelación la decide JCB.']);
        }
        if ($caso->fabricante_acepta !== null) {
            throw ValidationException::withMessages(['acepta' => 'Ya respondiste esta solicitud.']);
        }
        DB::transaction(function () use ($caso, $acepta, $comentario, $user) {
            $caso->update(['fabricante_acepta' => $acepta, 'fabricante_respuesta_at' => now()]);
            $texto = $acepta ? 'El fabricante acepta la cancelación.' : 'El fabricante no acepta la cancelación.';
            if ($comentario) {
                $this->filtro->exigirSinContacto(['comentario' => $comentario]);
                $texto .= ' '.$comentario;
            }
            $this->guardarMensaje($caso, $texto, null, $user, 'fabricante');
            $this->bitacora->registrar(($acepta ? 'Aceptó' : 'No aceptó')." la cancelación {$caso->codigo}", 'Reclamos y casos', $caso);
        });
        $this->notificaciones->aModulo('casos', "{$caso->codigo}: el fabricante ".($acepta ? 'acepta' : 'no acepta').' la cancelación', "/casos/{$caso->id}");
    }

    /** Lo que se reembolsaría al aprobar la cancelación hoy (P-58). Recibe la orden completa si ya está cargada. */
    public function reembolsoCancelacion(Caso $caso, ?Orden $o = null): array
    {
        $o ??= Orden::with('anticipo')->findOrFail($caso->orden_id);
        $a = $o->anticipo;
        $valido = $a && in_array($a->estado, Anticipo::VALIDOS, true);
        $monto = $valido ? (float) $a->monto : 0.0;
        $pagado = $o->hito_actual >= 2 ? $o->pagadoFabricante() : 0.0;

        return ['anticipo' => $valido ? $a->codigo : null, 'monto_anticipo' => $monto, 'pagado_taller' => $pagado,
            'reembolso' => round(max(0, $monto - $pagado), 2)];
    }

    /** P-58: JCB aprueba la cancelación. Nadie aprueba lo que solicitó (P-47). */
    public function aprobarCancelacion(Caso $caso, string $resolucion, User $user): void
    {
        $this->exigirJcb($user, 'aprobar');
        // La lista carga la orden con pocas columnas: aquí se necesita completa.
        $o = Orden::with(['anticipo', 'comprador', 'fabricante'])->findOrFail($caso->orden_id);
        $caso->setRelation('orden', $o);
        if ($error = $this->motivoNoAprobar($caso, $user)) {
            throw ValidationException::withMessages(['caso' => $error]);
        }

        $r = DB::transaction(function () use ($caso, $o, $resolucion, $user) {
            // E52: mismo orden de bloqueo que ADVANCE CONTROL y los pagos (orden, luego anticipo); el reembolso se calcula con los datos bloqueados.
            Orden::whereKey($o->id)->lockForUpdate()->first();
            Anticipo::where('orden_id', $o->id)->lockForUpdate()->get();
            $o->refresh();
            $caso->refresh()->setRelation('orden', $o);
            if ($error = $this->motivoNoAprobar($caso, $user)) {
                throw ValidationException::withMessages(['caso' => $error]);
            }
            $r = $this->reembolsoCancelacion($caso, $o);
            $o->update(['cancelada_at' => now()]);
            $this->pagos->alCancelarOrden($o, $user);
            if ($r['anticipo']) {
                $o->anticipo->update(['estado' => Anticipo::REEMBOLSADO, 'monto_reembolsado' => $r['reembolso']]);
            }
            $caso->update(['monto_reembolso' => $r['reembolso']]);
            $this->finalizar($caso, Caso::RESUELTO, $resolucion, $user, false);
            $this->bitacora->registrar("Canceló la orden {$o->codigo} ({$caso->codigo}). Reembolso: ".Formato::monto($r['reembolso']), 'Reclamos y casos', $o);

            return $r;
        });
        $texto = "La orden {$o->codigo} quedó cancelada".($r['anticipo'] ? '. Reembolso del anticipo: '.Formato::monto($r['reembolso']) : '').'.';
        $this->notificaciones->enviar($o->comprador->usuarios()->get(), 'caso', $texto, "/mis-casos/{$caso->id}");
        $this->notificaciones->enviar($o->fabricante->usuarios()->get(), 'caso', "La orden {$o->codigo} quedó cancelada.", "/mis-casos/{$caso->id}");
        if ($r['anticipo']) {
            $this->notificaciones->aModulo('advance', 'Devolver '.Formato::monto($r['reembolso'])." del anticipo {$r['anticipo']} por la cancelación de {$o->codigo}", '/advance-control');
        }
    }

    /** Por qué no se puede aprobar hoy la cancelación (null si se puede). El nivel «Aprobar» se exige aparte. */
    public function motivoNoAprobar(Caso $caso, User $user): ?string
    {
        $o = $caso->orden;

        return match (true) {
            $caso->tipo !== Caso::CANCELACION || ! $caso->enCurso() => 'Este caso no es una cancelación en curso.',
            $caso->user_id === $user->id => 'No puedes aprobar una cancelación que solicitaste.',
            $o->cancelada_at !== null => 'La orden ya está cancelada.',
            $o->hito_actual >= 4 => 'La orden ya se despachó: no se puede cancelar.',
            $caso->requiereFabricante() && $caso->fabricante_acepta !== true => 'La producción ya se inició: falta que el fabricante acepte la cancelación.',
            default => null,
        };
    }

    /** P-58: JCB rechaza la cancelación (nivel «Aprobar»). */
    public function rechazarCancelacion(Caso $caso, string $resolucion, User $user): void
    {
        $this->exigirJcb($user, 'aprobar');
        if ($caso->tipo !== Caso::CANCELACION) {
            throw ValidationException::withMessages(['caso' => 'Este caso no es una cancelación.']);
        }
        $this->finalizar($caso, Caso::RECHAZADO, $resolucion, $user);
    }

    public function puedeVerAdjunto(User $user, CasoMensaje $m): bool
    {
        return $this->visiblesPara($user)->whereKey($m->caso_id)->exists();
    }

    private function finalizar(Caso $caso, string $estado, string $resolucion, User $user, bool $avisar = true): void
    {
        if (! in_array($estado, [Caso::RESUELTO, Caso::RECHAZADO], true) || ! $caso->enCurso()) {
            throw ValidationException::withMessages(['estado' => "El caso está «{$caso->estado}»."]);
        }
        $caso->update(['estado' => $estado, 'resolucion' => $resolucion, 'resuelto_por' => $user->id, 'resuelto_at' => now()]);
        $this->bitacora->registrar("Caso {$caso->codigo}: {$estado}", 'Reclamos y casos', $caso);
        if ($avisar) {
            $this->avisarPartes($caso, "Caso {$caso->codigo}: {$estado}", $user);
        }
    }

    private function guardarMensaje(Caso $caso, string $texto, ?UploadedFile $adjunto, User $user, string $parte): CasoMensaje
    {
        $datos = ['user_id' => $user->id, 'parte' => $parte, 'texto' => $texto];
        if ($adjunto) {
            $datos += [
                'adjunto_ruta' => $adjunto->storeAs("casos/{$caso->id}", Str::uuid().'.'.strtolower($adjunto->extension()), 'local'),
                'adjunto_mime' => $adjunto->getMimeType(),
                'adjunto_nombre' => mb_substr($adjunto->getClientOriginalName(), 0, 200),
            ];
        }

        return $caso->mensajes()->create($datos);
    }

    /** Avisa a las partes del caso que pueden verlo, menos a quien hizo la acción. */
    private function avisarPartes(Caso $caso, string $texto, User $actor): void
    {
        $caso->loadMissing('comprador', 'fabricante');
        $destinos = $caso->abierto_por === 'fabricante' ? [$caso->fabricante] : [$caso->comprador, $caso->fabricante];
        foreach ($destinos as $empresa) {
            $usuarios = $empresa->usuarios()->whereKeyNot($actor->id)->get();
            $this->notificaciones->enviar($usuarios, 'caso', $texto, "/mis-casos/{$caso->id}");
        }
    }

    private function exigirJcb(User $user, string $nivel): void
    {
        if ($this->ordenes->parte($user) !== null || ! $user->puede('casos', $nivel)) {
            throw new AccessDeniedHttpException($nivel === 'aprobar' ? 'Esta acción requiere el nivel «Aprobar» en Reclamos y casos.' : 'No tienes permiso para gestionar casos.');
        }
    }
}
