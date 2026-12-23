<?php

namespace App\Services;

use App\Models\Comprador;
use App\Models\Comunicado;
use App\Models\Fabricante;
use App\Models\Orden;
use App\Models\PrimerPaso;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Ayuda y soporte (tickets y primeros pasos) y comunicados de JCB. */
class SoporteService
{
    /** Preguntas frecuentes del prototipo. */
    public const FAQ = [
        ['¿Cómo funciona el anticipo?', 'Registras el anticipo con su comprobante; JCB lo verifica y lo vincula a una sola orden. Con el anticipo confirmado se inicia la producción.'],
        ['¿Puedo contactar al fabricante por fuera de la plataforma?', 'No durante la operación. El chat protegido retiene teléfonos, correos y enlaces para proteger a ambas partes.'],
        ['¿Qué es la modalidad A y B?', 'A: JCB intermedia y cobra una comisión. B: JCB compra al fabricante y revende, con un margen. Se elige al aceptar la cotización y no puede cambiarse.'],
        ['¿Cómo sé qué pasa con mi pedido?', 'Cada orden muestra seis hitos TRADE PROTECT con fechas y evidencias, y recibes una notificación en cada avance.'],
        ['¿Qué hago si hay un problema con la mercadería?', 'Abre un reclamo desde la orden o en «Reclamos y devoluciones» dentro de las :horas horas de la entrega. Cada caso tiene un responsable y un plazo de respuesta en días hábiles.'],
        ['¿Puedo cancelar una orden?', 'Sí, antes del despacho: solicítalo en «Reclamos y devoluciones». Si la producción ya empezó, el fabricante debe aceptar y se descuenta lo ya pagado al taller. Después del despacho corresponde una devolución.'],
    ];

    /** Primeros pasos por tipo de usuario (prototipo). */
    public const PRIMEROS_PASOS = [
        'comprador' => ['Completa los datos de tu empresa', 'Explora el catálogo y guarda favoritos', 'Solicita tu primera cotización', 'Registra un anticipo', 'Recomienda a una empresa y gana premios'],
        'fabricante' => ['Completa tu verificación', 'Sube tu primer producto con fotos y video', 'Responde una solicitud de cotización', 'Actualiza un hito de producción', 'Recomienda a una empresa y gana premios'],
        'interno' => ['Revisa el centro de control', 'Evalúa un fabricante en revisión', 'Verifica un anticipo', 'Resuelve un mensaje retenido del chat', 'Publica un comunicado'],
    ];

    public function __construct(
        private readonly SecuenciaService $secuencias,
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
    ) {}

    public function esSoporte(User $user): bool
    {
        return $user->empresa() === null && $user->puedeUsarModulo('ayuda');
    }

    /** JCB ve todos los tickets; cada usuario de empresa, los de su empresa. */
    public function ticketsPara(User $user): Builder
    {
        $q = Ticket::query()->with(['mensajes.usuario:id,name', 'usuario:id,name', 'empresa', 'orden:id,codigo']);
        if ($this->esSoporte($user)) {
            return $q;
        }
        $e = $user->empresa();

        return $e ? $q->where('empresa_type', $e->getMorphClass())->where('empresa_id', $e->id) : $q->where('user_id', $user->id);
    }

    public function ticket(User $user, int $id): Ticket
    {
        return $this->ticketsPara($user)->find($id) ?? throw new NotFoundHttpException('El ticket no existe.');
    }

    /** Órdenes de la empresa del usuario, para relacionar un ticket (las 100 últimas). */
    public function ordenesPara(User $user): \Illuminate\Support\Collection
    {
        $e = $user->empresa();

        return Orden::where($e->tipoEmpresa().'_id', $e->id)->latest('id')->limit(100)->get(['id', 'codigo']);
    }

    public function abrir(User $user, string $asunto, string $mensaje, ?string $area = null, ?string $prioridad = null, ?int $ordenId = null): Ticket
    {
        $e = $user->empresa();
        // La orden se busca entre las de su empresa: el id del formulario nunca alcanza para señalar una ajena.
        if ($ordenId && (! $e || ! Orden::where($e->tipoEmpresa().'_id', $e->id)->whereKey($ordenId)->exists())) {
            throw ValidationException::withMessages(['orden_id' => 'Elige una de tus órdenes.']);
        }
        $extra = array_filter(['area' => $area, 'prioridad' => $prioridad, 'orden_id' => $ordenId]);
        $t = DB::transaction(function () use ($user, $e, $asunto, $mensaje, $extra) {
            $t = Ticket::create(['codigo' => 'TK-'.str_pad((string) $this->secuencias->siguiente('TK'), 4, '0', STR_PAD_LEFT),
                'user_id' => $user->id, 'empresa_type' => $e?->getMorphClass(), 'empresa_id' => $e?->id, 'asunto' => $asunto, 'estado' => Ticket::ABIERTO] + $extra);
            $t->mensajes()->create(['user_id' => $user->id, 'de_jcb' => false, 'mensaje' => $mensaje]);
            $this->bitacora->registrar("Abrió el ticket {$t->codigo}: {$asunto}", 'Soporte', $t);

            return $t;
        });
        $alta = $prioridad === 'Alta' ? ' (prioridad alta)' : '';
        $this->notificaciones->aModulo('ayuda', "Nuevo ticket de soporte {$t->codigo}{$alta}: {$asunto}", '/ayuda');

        return $t;
    }

    /** Responder: si responde JCB pasa a Respondido y se avisa al usuario; si responde el usuario vuelve a Abierto. */
    public function responder(Ticket $t, User $user, string $mensaje): void
    {
        if ($t->estado === Ticket::CERRADO) {
            throw ValidationException::withMessages(['mensaje' => 'El ticket está cerrado.']);
        }
        $jcb = $this->esSoporte($user);
        $t->mensajes()->create(['user_id' => $user->id, 'de_jcb' => $jcb, 'mensaje' => $mensaje]);
        $t->update(['estado' => $jcb ? Ticket::RESPONDIDO : Ticket::ABIERTO]);
        if ($jcb) {
            $this->notificaciones->enviar($t->usuario, 'novedades', "Soporte respondió tu ticket {$t->codigo}", '/ayuda');
        } else {
            $this->notificaciones->aModulo('ayuda', "Nueva respuesta en el ticket {$t->codigo}", '/ayuda');
        }
    }

    public function cerrar(Ticket $t, User $user): void
    {
        if (! $this->esSoporte($user)) {
            throw ValidationException::withMessages(['ticket' => 'El ticket lo cierra el equipo de soporte.']);
        }
        $t->update(['estado' => Ticket::CERRADO]);
        $this->bitacora->registrar("Cerró el ticket {$t->codigo}", 'Soporte', $t);
    }

    public function tipoGuia(User $user): string
    {
        return $user->empresa()?->tipoEmpresa() ?? 'interno';
    }

    public function primerosPasos(User $user): array
    {
        $hechos = PrimerPaso::where('user_id', $user->id)->whereNotNull('completado_at')->pluck('paso')->all();

        return collect(self::PRIMEROS_PASOS[$this->tipoGuia($user)])->map(fn ($texto, $i) => ['paso' => $i + 1, 'texto' => $texto, 'completado' => in_array($i + 1, $hechos, true)])->all();
    }

    public function alternarPaso(User $user, int $paso): void
    {
        // E33: se marca o desmarca con la fecha, sin borrar la fila.
        $p = PrimerPaso::firstOrNew(['user_id' => $user->id, 'paso' => $paso]);
        $p->completado_at = $p->completado_at ? null : now();
        $p->save();
    }

    /** Comunicado a las cuentas activas (compradores Activos y fabricantes Aprobados, P-39). */
    public function comunicar(array $d, User $user): Comunicado
    {
        $empresas = collect();
        if ($d['audiencia'] !== 'Fabricantes') {
            $empresas = $empresas->merge(Comprador::where('estado', Comprador::ACTIVO)->get());
        }
        if ($d['audiencia'] !== 'Compradores') {
            $empresas = $empresas->merge(Fabricante::where('estado', Fabricante::APROBADO)->get());
        }
        $c = Comunicado::create($d + ['cuentas' => $empresas->count(), 'user_id' => $user->id]);
        foreach ($empresas as $e) {
            // El aviso lleva el mensaje (la campana muestra hasta 500 caracteres).
            $this->notificaciones->enviar($e->usuarios()->where('activo', true)->get(), 'novedades',
                mb_strimwidth("Comunicado de JCB: {$c->titulo}. {$c->mensaje}", 0, 500, '…'), null);
        }
        $this->bitacora->registrar("Envió el comunicado «{$c->titulo}» a {$c->cuentas} cuentas ({$c->audiencia})", 'Comunicados', $c);

        return $c;
    }
}
