<?php

namespace App\Services;

use App\Models\Calificacion;
use App\Models\Comprador;
use App\Models\Fabricante;
use App\Models\Incidencia;
use App\Models\Orden;
use App\Models\OrdenEvidencia;
use App\Models\OrdenHito;
use App\Models\Recepcion;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Reglas de la orden: hitos TRADE PROTECT, términos, evidencias, incidencias, recepción, saldo y calificación. */
class OrdenService
{
    /** Módulos internos que ven todas las órdenes. */
    public const MODULOS_INTERNOS = ['ordenes', 'advance', 'recepcion', 'planificacion', 'almacen', 'envios', 'pagos_fabricante'];

    public function __construct(
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
        private readonly FiltroContactoService $filtro,
        private readonly AlmacenService $almacen,
    ) {}

    public function visiblesPara(User $user): Builder
    {
        $q = Orden::query()->with(['comprador:id,razon_social,ciudad,plan_id', 'fabricante:id,razon_social,rubro,ruc,plan_id', 'producto.imagenes', 'hitos', 'incidencias', 'anticipo', 'cotizacion:id,codigo']);
        $e = $user->empresa();

        return match (true) {
            $e instanceof Comprador => $q->where('comprador_id', $e->id),
            $e instanceof Fabricante => $q->where('fabricante_id', $e->id),
            collect(self::MODULOS_INTERNOS)->contains(fn ($m) => $user->puedeUsarModulo($m)) => $q,
            default => $q->whereRaw('1 = 0'),
        };
    }

    public function propia(User $user, int $id): Orden
    {
        return $this->visiblesPara($user)->find($id) ?? throw new NotFoundHttpException('La orden no existe.');
    }

    public function parte(User $user): ?string
    {
        $e = $user->empresa();

        return $e instanceof Comprador ? 'comprador' : ($e instanceof Fabricante ? 'fabricante' : null);
    }

    /**
     * Registra el siguiente hito. 1 se registra al vincular el anticipo y 5 al registrar la recepción (P-18).
     * 2 a 4: el fabricante (o JCB). 6: con la fecha de entrega del envío (P-20). El hito 2 exige los términos de ambas partes (P-19).
     */
    public function avanzarHito(Orden $o, int $numero, User $user): Orden
    {
        if ($numero !== $o->hito_actual + 1) {
            throw ValidationException::withMessages(['numero' => 'Los hitos se registran en orden: el siguiente es «'.(Orden::ETAPAS[$o->hito_actual + 1] ?? '—').'».']);
        }
        $parte = $this->parte($user);
        $error = match (true) {
            $numero === 1 => 'Este hito se registra al vincular el anticipo en ADVANCE CONTROL.',
            $numero === 5 => 'Este hito se registra al registrar la recepción en «Recepción y logística».',
            $numero === 6 => 'La entrega se registra con la fecha de entrega de la ficha de envío, en «Embalaje y envío» (P-20).',
            in_array($numero, [2, 3, 4], true) && $parte === 'comprador' => 'Este hito lo reporta el fabricante.',
            $parte === null && ! $user->puedeUsarModulo('ordenes') => 'No tienes permiso para registrar hitos.',
            $numero === 2 && ! $o->terminosCompletos() => 'La producción no se inicia hasta que el comprador y el fabricante acepten los términos.',
            default => null,
        };
        if ($error) {
            throw ValidationException::withMessages(['numero' => $error]);
        }
        $this->registrarHito($o, $numero, $user);

        return $o->fresh();
    }

    private function registrarHito(Orden $o, int $numero, User $user): void
    {
        DB::transaction(function () use ($o, $numero, $user) {
            OrdenHito::where('orden_id', $o->id)->where('numero', $numero)->update(['fecha_real' => now(), 'registrado_por' => $user->id]);
            $o->update(['hito_actual' => $numero]); // evento updated: el hito 6 aplica el anticipo (regla 6)
            $this->bitacora->registrar('Hito «'.Orden::ETAPAS[$numero]."» en {$o->codigo}", 'TRADE PROTECT', $o);
        });
        $texto = "{$o->codigo}: ".Orden::ETAPAS[$numero];
        $this->notificaciones->enviar($o->comprador->usuarios()->get(), 'avance_orden', $texto, "/mis-ordenes/{$o->id}");
        if ($this->parte($user) !== 'fabricante') {
            $this->notificaciones->enviar($o->fabricante->usuarios()->get(), 'avance_orden', $texto, "/mis-ordenes/{$o->id}");
        }
        $this->notificaciones->aModulo('ordenes', "{$o->codigo} avanzó: ".Orden::ETAPAS[$numero], "/ordenes/{$o->id}");
    }

    public function aceptarTerminos(Orden $o, User $user, ?string $ip): void
    {
        $parte = $this->parte($user) ?? throw new AccessDeniedHttpException('Los términos los aceptan el comprador y el fabricante.');
        if ($o->terminos()->where('parte', $parte)->exists()) {
            throw ValidationException::withMessages(['terminos' => 'Ya aceptaste los términos de esta orden.']);
        }
        $o->terminos()->create(['parte' => $parte, 'user_id' => $user->id, 'aceptado_at' => now(), 'ip' => $ip]);
        $this->bitacora->registrar("Términos de {$o->codigo} aceptados por {$parte}", 'TRADE PROTECT', $o);
    }

    /** Evidencias de producción (fotos, video o informe) del fabricante, desde "Anticipo confirmado" hasta "Despachado". */
    public function subirEvidencia(Orden $o, UploadedFile $archivo, User $user): OrdenEvidencia
    {
        if ($this->parte($user) !== 'fabricante') {
            throw new AccessDeniedHttpException('Las evidencias las carga el fabricante.');
        }
        if ($o->hito_actual < 1 || $o->hito_actual > 4) {
            throw ValidationException::withMessages(['archivo' => 'Las evidencias se cargan durante la producción (desde «Anticipo confirmado» hasta «Despachado desde Gamarra»).']);
        }
        $mime = (string) $archivo->getMimeType();
        $tipo = str_starts_with($mime, 'image/') ? 'foto' : (str_starts_with($mime, 'video/') ? 'video' : 'documento');
        $ruta = $archivo->storeAs("ordenes/{$o->id}/evidencias", Str::uuid().'.'.strtolower($archivo->extension()), 'local');
        $e = $o->evidencias()->create(['hito' => $o->hito_actual, 'tipo' => $tipo, 'ruta' => $ruta, 'mime' => $mime,
            'nombre_original' => mb_substr($archivo->getClientOriginalName(), 0, 200), 'user_id' => $user->id]);
        $this->bitacora->registrar("Cargó evidencia ({$tipo}) en {$o->codigo}", 'TRADE PROTECT', $o);

        return $e;
    }

    /** Incidencias: las reporta el comprador (hasta 72 h después de la entrega) o JCB. */
    public function reportarIncidencia(Orden $o, string $descripcion, User $user): Incidencia
    {
        $parte = $this->parte($user);
        if ($parte === 'fabricante') {
            throw new AccessDeniedHttpException('El fabricante responde las incidencias; no las reporta.');
        }
        if ($parte === null && ! $user->puedeUsarModulo('ordenes')) {
            throw new AccessDeniedHttpException;
        }
        if ($parte === 'comprador' && $o->hito_actual === 6) {
            $entrega = $o->hitos->firstWhere('numero', 6)?->fecha_real;
            $horas = $o->horasIncidencia();
            if ($entrega && $entrega->lt(now()->subHours($horas))) {
                throw ValidationException::withMessages(['descripcion' => "El plazo de {$horas} horas desde la entrega para reportar incidencias ya venció."]);
            }
        }
        $this->filtro->exigirSinContacto(['descripcion' => $descripcion]);
        $i = $o->incidencias()->create(['descripcion' => $descripcion, 'reportada_por' => $parte === 'comprador' ? 'Comprador' : 'JCB',
            'user_id' => $user->id, 'estado' => Incidencia::ABIERTA]);
        $this->bitacora->registrar("Abrió una incidencia en {$o->codigo}", 'TRADE PROTECT', $o);
        $this->notificaciones->aModulo('ordenes', "Incidencia reportada en {$o->codigo}", "/ordenes/{$o->id}");
        $this->notificaciones->enviar($o->fabricante->usuarios()->get(), 'incidencia', "Incidencia reportada en {$o->codigo}", "/mis-ordenes/{$o->id}");
        if ($parte !== 'comprador') {
            $this->notificaciones->enviar($o->comprador->usuarios()->get(), 'incidencia', "Incidencia abierta en {$o->codigo} en seguimiento por JCB", "/mis-ordenes/{$o->id}");
        }

        return $i;
    }

    public function responderIncidencia(Orden $o, Incidencia $i, string $respuesta, User $user): void
    {
        if ($this->parte($user) !== 'fabricante' || $i->orden_id !== $o->id || $i->estado !== Incidencia::ABIERTA) {
            throw ValidationException::withMessages(['respuesta' => 'No se puede responder esta incidencia.']);
        }
        $this->filtro->exigirSinContacto(['respuesta' => $respuesta]);
        $i->update(['respuesta_fabricante' => $respuesta]);
        $this->bitacora->registrar("El fabricante respondió una incidencia en {$o->codigo}", 'TRADE PROTECT', $o);
        $this->notificaciones->aModulo('ordenes', "El fabricante respondió la incidencia de {$o->codigo}", "/ordenes/{$o->id}");
    }

    public function resolverIncidencia(Orden $o, Incidencia $i, string $resolucion, User $user): void
    {
        if ($this->parte($user) !== null || ! $user->puedeUsarModulo('ordenes') || $i->orden_id !== $o->id || $i->estado !== Incidencia::ABIERTA) {
            throw ValidationException::withMessages(['resolucion' => 'No se puede resolver esta incidencia.']);
        }
        $i->update(['estado' => Incidencia::RESUELTA, 'resolucion' => $resolucion, 'resuelta_por' => $user->id, 'resuelta_at' => now()]);
        $this->bitacora->registrar("Resolvió una incidencia en {$o->codigo}", 'TRADE PROTECT', $o);
        $this->notificaciones->enviar($o->comprador->usuarios()->get(), 'incidencia', "Incidencia resuelta en {$o->codigo}", "/mis-ordenes/{$o->id}");
    }

    /** Recepción en el almacén de JCB: marca el hito 5 (P-18). */
    public function registrarRecepcion(Orden $o, array $d, User $user): Recepcion
    {
        if ($o->hito_actual !== 4) {
            throw ValidationException::withMessages(['orden' => 'Solo se recibe una orden despachada desde Gamarra.']);
        }
        $r = DB::transaction(function () use ($o, $d, $user) {
            $unidades = (int) $d['unidades'];
            $ubicacion = (int) $d['ubicacion_id'];
            unset($d['unidades'], $d['ubicacion_id']);
            $r = $o->recepcion()->create($d + ['registrado_por' => $user->id]);
            $this->bitacora->registrar("Registró la recepción de {$o->codigo} ({$r->estado}, {$r->bultos} bultos)", 'Recepción', $o);
            // La misma acción crea el ingreso al almacén (P-18).
            $this->almacen->ingreso($o, $unidades, $ubicacion, "Recepción {$r->estado}", $user);

            return $r;
        });
        $this->registrarHito($o, 5, $user);

        return $r;
    }

    /** Hito 6 "Entregado al comprador": lo registra la ficha de envío con su fecha de entrega (P-20). */
    public function registrarEntrega(Orden $o, User $user): void
    {
        if ($o->hito_actual !== 5) {
            throw ValidationException::withMessages(['fecha_entrega' => 'Solo se entrega una orden recibida en JCB.']);
        }
        $this->registrarHito($o, 6, $user);
    }

    public function registrarPagoSaldo(Orden $o, string $referencia): void
    {
        if ($o->hito_actual < 4 || $o->saldo_pagado_at) {
            throw ValidationException::withMessages(['referencia' => 'El saldo se registra cuando la orden fue despachada y aún no está pagado.']);
        }
        $o->update(['saldo_pagado_at' => now(), 'saldo_referencia' => $referencia]);
        $this->bitacora->registrar("Saldo de {$o->codigo} registrado como pagado ({$referencia})", 'ADVANCE CONTROL', $o);
        $this->notificaciones->enviar($o->comprador->usuarios()->get(), 'anticipo_confirmado', "Registramos el pago del saldo de {$o->codigo}", "/mis-ordenes/{$o->id}");
    }

    /** Calificación del comprador al fabricante: una vez, con la orden entregada. */
    public function calificar(Orden $o, int $estrellas, ?string $comentario, User $user): Calificacion
    {
        if ($this->parte($user) !== 'comprador' || $o->hito_actual !== 6) {
            throw ValidationException::withMessages(['estrellas' => 'Se califica al fabricante cuando la orden fue entregada.']);
        }
        if ($o->calificacion) {
            throw ValidationException::withMessages(['estrellas' => 'Ya calificaste esta orden.']);
        }
        $this->filtro->exigirSinContacto(['comentario' => $comentario]);
        $c = $o->calificacion()->create(['fabricante_id' => $o->fabricante_id, 'comprador_id' => $o->comprador_id, 'estrellas' => $estrellas, 'comentario' => $comentario]);
        $this->bitacora->registrar("Calificó con {$estrellas} estrellas a «{$o->fabricante->razon_social}» por {$o->codigo}", 'Calificaciones', $o);

        return $c;
    }
}
