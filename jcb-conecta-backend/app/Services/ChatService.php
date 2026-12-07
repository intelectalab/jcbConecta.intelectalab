<?php

namespace App\Services;

use App\Models\ChatApelacion;
use App\Models\ChatHilo;
use App\Models\ChatMensaje;
use App\Models\Comprador;
use App\Models\Cotizacion;
use App\Models\Fabricante;
use App\Models\Orden;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Chat protegido: conversaciones comprador-fabricante con retención de datos de contacto y revisión de JCB. */
class ChatService
{
    public function __construct(
        private readonly FiltroContactoService $filtro,
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
    ) {}

    public function hilosDe(User $user): Builder
    {
        $e = $user->empresa();
        $q = ChatHilo::query()->with(['comprador:id,razon_social', 'fabricante:id,razon_social'])->orderByDesc('ultimo_mensaje_at')->orderByDesc('id');

        return match (true) {
            $e instanceof Comprador => $q->where('comprador_id', $e->id),
            $e instanceof Fabricante => $q->where('fabricante_id', $e->id),
            default => $q,
        };
    }

    /** Hilo de la empresa del usuario; 404 si no le pertenece. */
    public function hiloPropio(User $user, int $id): ChatHilo
    {
        return $this->hilosDe($user)->find($id) ?? throw new NotFoundHttpException('La conversación no existe.');
    }

    /** Abre (o reutiliza) la conversación con la contraparte, general o sobre una cotización u orden. */
    public function abrir(User $user, ?int $fabricanteId, ?Cotizacion $cotizacion = null, ?Orden $orden = null): ChatHilo
    {
        $e = $user->empresa();
        $ref = $cotizacion ?? $orden;
        if ($ref) {
            $esParte = ($e instanceof Comprador && $ref->comprador_id === $e->id) || ($e instanceof Fabricante && $ref->fabricante_id === $e->id);
            if (! $esParte) {
                throw new NotFoundHttpException('La referencia no existe.');
            }
            $compradorId = $ref->comprador_id;
            $fabricanteId = $ref->fabricante_id;
        } else {
            if (! $e instanceof Comprador) {
                throw ValidationException::withMessages(['fabricante_id' => 'Solo el comprador inicia una consulta general.']);
            }
            $f = Fabricante::where('estado', Fabricante::APROBADO)->find($fabricanteId) ?? throw new NotFoundHttpException('El fabricante no existe.');
            $compradorId = $e->id;
            $fabricanteId = $f->id;
        }

        return ChatHilo::firstOrCreate([
            'comprador_id' => $compradorId, 'fabricante_id' => $fabricanteId,
            'referencia_tipo' => $cotizacion ? 'cotizacion' : ($orden ? 'orden' : 'consulta'),
            'referencia_id' => $ref?->id,
        ], ['referencia' => $ref?->codigo ?? 'Consulta']);
    }

    /** Mensajes que ve el usuario: los publicados de la contraparte y todos los propios (con su estado). JCB ve todo. */
    public function mensajes(ChatHilo $h, User $user): array
    {
        $propio = $this->parte($user);

        return $h->mensajes()->with('apelacion')->get()
            ->filter(fn (ChatMensaje $m) => $propio === null || $m->emisor === $propio || $m->esVisibleParaContraparte())
            ->map(fn (ChatMensaje $m) => [
                'id' => $m->id, 'emisor' => $m->emisor, 'propio' => $m->emisor === $propio,
                'texto' => $m->emisor === $propio || $propio === null ? $m->texto : ($m->texto_publicado ?? $m->texto),
                'texto_publicado' => $propio === null ? $m->texto_publicado : null,
                'estado' => $m->estado, 'motivo' => $m->emisor === $propio || $propio === null ? $m->motivo : null,
                'apelacion' => $m->apelacion?->estado, 'fecha' => $m->created_at,
            ])->values()->all();
    }

    public function enviar(ChatHilo $h, User $user, string $texto): ChatMensaje
    {
        $emisor = $this->parte($user) ?? throw ValidationException::withMessages(['texto' => 'JCB supervisa las conversaciones en modo lectura.']);
        $motivo = $this->filtro->detectar($texto);

        $m = DB::transaction(function () use ($h, $user, $texto, $emisor, $motivo) {
            $m = $h->mensajes()->create([
                'emisor' => $emisor, 'user_id' => $user->id, 'texto' => $texto,
                'texto_publicado' => $motivo ? null : $texto,
                'estado' => $motivo ? ChatMensaje::PENDIENTE : ChatMensaje::PUBLICADO, 'motivo' => $motivo,
            ]);
            $h->update(['ultimo_mensaje_at' => now()]);

            return $m;
        });

        if ($motivo) {
            $this->bitacora->registrar("Retuvo un mensaje ({$motivo}) en {$h->referencia}", 'Chat protegido', $m);
            $this->notificaciones->aModulo('chat_revision', 'Mensaje retenido por datos de contacto', '/chat-revision');
        } else {
            $this->notificaciones->enviar($this->contraparte($h, $emisor)->usuarios()->get(), 'mensaje_chat', "Nuevo mensaje en {$h->referencia}", '/chat');
        }

        return $m;
    }

    /** JCB aprueba (publica con los datos ocultos) o bloquea un mensaje retenido. */
    public function revisar(ChatMensaje $m, bool $aprobar, User $actor): void
    {
        if (! in_array($m->estado, [ChatMensaje::PENDIENTE], true)) {
            throw ValidationException::withMessages(['mensaje' => 'El mensaje ya fue revisado.']);
        }
        $this->resolver($m, $aprobar, $actor);
        $m->apelacion?->estado === ChatApelacion::PENDIENTE
            && $m->apelacion->update(['estado' => $aprobar ? ChatApelacion::ACEPTADA : ChatApelacion::RECHAZADA, 'resuelta_por' => $actor->id, 'resuelta_at' => now()]);
    }

    /** El autor apela una retención o un bloqueo (P-37), una sola vez. */
    public function apelar(ChatMensaje $m, User $user, string $motivo): ChatApelacion
    {
        if ($m->user_id !== $user->id) {
            throw new NotFoundHttpException('El mensaje no existe.');
        }
        if (! in_array($m->estado, [ChatMensaje::PENDIENTE, ChatMensaje::BLOQUEADO], true) || $m->apelacion) {
            throw ValidationException::withMessages(['motivo' => 'Este mensaje no se puede apelar.']);
        }
        $a = $m->apelacion()->create(['motivo' => $motivo, 'estado' => ChatApelacion::PENDIENTE]);
        $this->bitacora->registrar("Apeló la retención de un mensaje en {$m->hilo->referencia}", 'Chat protegido', $m);
        $this->notificaciones->aModulo('chat_revision', 'Nueva apelación de un mensaje retenido', '/chat-revision');

        return $a;
    }

    /** Aceptar la apelación publica el mensaje con los datos ocultos; rechazarla lo deja bloqueado. */
    public function resolverApelacion(ChatApelacion $a, bool $aceptar, User $actor): void
    {
        if ($a->estado !== ChatApelacion::PENDIENTE) {
            throw ValidationException::withMessages(['apelacion' => 'La apelación ya fue resuelta.']);
        }
        DB::transaction(function () use ($a, $aceptar, $actor) {
            $a->update(['estado' => $aceptar ? ChatApelacion::ACEPTADA : ChatApelacion::RECHAZADA, 'resuelta_por' => $actor->id, 'resuelta_at' => now()]);
            $this->resolver($a->mensaje, $aceptar, $actor, true);
        });
    }

    private function resolver(ChatMensaje $m, bool $aprobar, User $actor, bool $porApelacion = false): void
    {
        $m->update($aprobar
            ? ['estado' => ChatMensaje::APROBADO, 'texto_publicado' => $this->filtro->ocultar($m->texto), 'revisado_por' => $actor->id, 'revisado_at' => now()]
            : ['estado' => ChatMensaje::BLOQUEADO, 'revisado_por' => $actor->id, 'revisado_at' => now()]);
        $h = $m->hilo;
        $this->bitacora->registrar(($aprobar ? 'Aprobó (con datos ocultos)' : 'Bloqueó').' un mensaje retenido'.($porApelacion ? ' por apelación' : '')." en {$h->referencia}", 'Chat protegido', $m);
        if ($aprobar) {
            $this->notificaciones->enviar($this->contraparte($h, $m->emisor)->usuarios()->get(), 'mensaje_chat', "Nuevo mensaje en {$h->referencia}", '/chat');
        }
    }

    public function parte(User $user): ?string
    {
        $e = $user->empresa();

        return $e instanceof Comprador ? 'comprador' : ($e instanceof Fabricante ? 'fabricante' : null);
    }

    private function contraparte(ChatHilo $h, string $emisor): Comprador|Fabricante
    {
        return $emisor === 'comprador' ? $h->fabricante : $h->comprador;
    }
}
