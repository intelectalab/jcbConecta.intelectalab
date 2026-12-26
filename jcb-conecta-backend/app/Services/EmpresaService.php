<?php

namespace App\Services;

use App\Models\Comprador;
use App\Models\EvaluacionCriterio;
use App\Models\Fabricante;
use App\Models\Invitacion;
use App\Models\Plan;
use App\Models\User;
use App\Notifications\InvitacionFabricante;
use App\Support\Reglas;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** Reglas de negocio de fabricantes y compradores: estados, plan, invitación y evaluación. */
class EmpresaService
{
    public function __construct(
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
    ) {}

    public function invitarFabricante(array $datos): Fabricante
    {
        [$fabricante, $token] = DB::transaction(function () use ($datos) {
            $fabricante = Fabricante::create([
                'razon_social' => $datos['nombre'], 'rubro' => ($datos['rubro'] ?? null) ?: 'Por definir', 'correo' => $datos['correo'],
                'plan_id' => Plan::inicial('fabricante')->id, 'estado' => Fabricante::INVITADO, 'fecha_alta' => today(),
            ]);
            $token = Str::random(48);
            Invitacion::create(['fabricante_id' => $fabricante->id, 'correo' => $datos['correo'], 'token_hash' => hash('sha256', $token),
                'vence_at' => now()->addDays((int) Reglas::valor('invitacion_dias')), 'created_by' => auth()->id()]);
            $this->bitacora->registrar("Invitó al fabricante «{$fabricante->razon_social}»", 'Fabricantes', $fabricante);

            return [$fabricante, $token];
        });
        Notification::route('mail', $datos['correo'])->notify(new InvitacionFabricante($fabricante->razon_social, $token, (int) Reglas::valor('invitacion_dias')));

        return $fabricante;
    }

    /** Acciones de estado del fabricante: aprobar, pedir_informacion, rechazar, suspender, reactivar. */
    public function accionFabricante(Fabricante $f, string $accion): Fabricante
    {
        $destino = match ($accion) {
            'aprobar', 'reactivar' => Fabricante::APROBADO,
            'pedir_informacion' => Fabricante::EN_REVISION,
            'rechazar' => Fabricante::RECHAZADO,
            'suspender' => Fabricante::SUSPENDIDO,
        };
        if (! $f->puedePasarA($destino)) {
            throw ValidationException::withMessages(['accion' => "Un fabricante en estado «{$f->estado}» no puede pasar a «{$destino}»."]);
        }
        // E58: solo se reactiva sin revisar a quien ya estuvo aprobado (Suspendido).
        if ($destino === Fabricante::APROBADO && $f->estado !== Fabricante::SUSPENDIDO && ($motivo = $f->motivoNoAprobable())) {
            throw ValidationException::withMessages(['accion' => $motivo]);
        }

        DB::transaction(function () use ($f, $destino) {
            $anterior = $f->estado;
            // El evento updated de la empresa habilita o bloquea a sus usuarios (E23). "Pedir información" puede
            // mantener el estado En revisión (sin evento): igual se habilita a quien aún no tenía acceso.
            $f->update(['estado' => $destino]);
            if (! $f->wasChanged('estado')) {
                $f->sincronizarAccesoUsuarios();
            }
            $this->bitacora->registrar("Fabricante «{$f->razon_social}»: {$anterior} → {$destino}", 'Fabricantes', $f);
        });

        [$texto, $enlace] = match ($destino) {
            Fabricante::APROBADO => ['¡Tu cuenta fue aprobada! Ya puedes publicar productos.', null],
            Fabricante::EN_REVISION => ['JCB necesita más información para evaluar tu cuenta. Ingresa a «Mi verificación» y completa tus documentos.', '/mi-verificacion'],
            default => ['Tu cuenta quedó en estado «'.mb_strtolower($destino).'». JCB te contactará.', null],
        };
        $this->notificaciones->enviar($f->usuarios()->get(), 'novedades', $texto, $enlace);

        return $f;
    }

    /** Acciones de estado del comprador: aprobar, suspender, reactivar. */
    public function accionComprador(Comprador $c, string $accion): Comprador
    {
        $destino = match ($accion) {
            'aprobar', 'reactivar' => Comprador::ACTIVO,
            'suspender' => Comprador::SUSPENDIDO,
        };
        if (! $c->puedePasarA($destino)) {
            throw ValidationException::withMessages(['accion' => "Un comprador en estado «{$c->estado}» no puede pasar a «{$destino}»."]);
        }
        if ($destino === Comprador::ACTIVO && $c->estado !== Comprador::SUSPENDIDO && ($faltan = $c->obligatoriosSinVerificar())) {
            throw ValidationException::withMessages(['accion' => 'Falta verificar: '.implode(', ', $faltan).'.']);
        }

        DB::transaction(function () use ($c, $destino) {
            $anterior = $c->estado;
            $c->update(['estado' => $destino]);
            $this->bitacora->registrar("Comprador «{$c->razon_social}»: {$anterior} → {$destino}", 'Compradores', $c);
        });
        $texto = $destino === Comprador::ACTIVO ? '¡Tu cuenta fue aprobada! Ya puedes cotizar en el catálogo.' : 'Tu cuenta fue suspendida. Comunícate con JCB.';
        $this->notificaciones->enviar($c->usuarios()->get(), 'novedades', $texto);

        return $c;
    }

    /** Cambio de plan por JCB. Anula un plan de premio vigente (vuelve a ser el plan normal). */
    public function cambiarPlan(Comprador|Fabricante $empresa, Plan $plan): void
    {
        if ($plan->tipo !== $empresa->tipoEmpresa()) {
            throw ValidationException::withMessages(['plan_id' => 'El plan no corresponde al tipo de empresa.']);
        }
        if ($plan->id === $empresa->plan_id) {
            return;
        }
        $anterior = $empresa->plan->nombre;
        $empresa->update(['plan_id' => $plan->id, 'plan_base_id' => null, 'premio_hasta' => null]);
        $this->bitacora->registrar("Plan de «{$empresa->razon_social}»: {$anterior} → {$plan->nombre}", 'Membresías', $empresa);
        $this->notificaciones->enviar($empresa->usuarios()->get(), 'novedades', "Tu plan cambió a {$plan->nombre}.", '/mi-membresia');
    }

    /** Guarda los puntajes (1 a 5) de la evaluación de un fabricante. */
    public function evaluar(Fabricante $f, array $puntajes, User $actor): void
    {
        $criterios = EvaluacionCriterio::pluck('nombre', 'id');
        DB::transaction(function () use ($f, $puntajes, $actor, $criterios) {
            foreach ($puntajes as $criterioId => $puntaje) {
                if (! isset($criterios[$criterioId])) {
                    throw ValidationException::withMessages(['puntajes' => 'Criterio de evaluación no válido.']);
                }
                $f->evaluaciones()->updateOrCreate(['criterio_id' => $criterioId], ['puntaje' => (int) $puntaje, 'evaluado_por' => $actor->id]);
            }
            $this->bitacora->registrar("Evaluó a «{$f->razon_social}» (puntaje promedio {$f->puntajePromedio()})", 'Evaluación de fabricantes', $f);
        });
    }
}
