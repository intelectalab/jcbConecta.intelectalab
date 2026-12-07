<?php

namespace App\Services;

use App\Models\Canje;
use App\Models\Comprador;
use App\Models\Fabricante;
use App\Models\Plan;
use App\Models\Premio;
use App\Models\Referido;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Recomienda y gana (reglas únicas, 4.7):
 *  - Puntos de un referido: al quedar Calificado recibe los puntos configurados por tipo (comprador / fabricante).
 *  - Puntos disponibles = puntos de referidos calificados dentro del plazo de vencimiento
 *    - puntos canjeados dentro de ese mismo plazo (sin negativos).
 *  - Nivel por referidos calificados: 0 Nuevo, 1 Aliado, 3 Impulsor, 6 Embajador, 10 Embajador Oro.
 *  - Premio upgrade: sube al plan siguiente por N meses y vuelve al plan base al vencer (tarea diaria premios:vencer).
 */
class ReferidoService
{
    public const NIVELES = [10 => 'Embajador Oro', 6 => 'Embajador', 3 => 'Impulsor', 1 => 'Aliado', 0 => 'Nuevo'];

    public function __construct(
        private readonly ConfiguracionService $config,
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
    ) {}

    public function mesesVencimiento(): int
    {
        return max(1, (int) $this->config->valor('ref_vencimiento_meses', 12));
    }

    public function puntosPorTipo(string $tipo): int
    {
        return (int) $this->config->valor($tipo === 'Comprador' ? 'ref_puntos_comprador' : 'ref_puntos_fabricante', $tipo === 'Comprador' ? 100 : 150);
    }

    public function puntos(Model $empresa): int
    {
        $desde = now()->subMonths($this->mesesVencimiento());
        $ganados = (int) $empresa->referidos()->where('estado', Referido::CALIFICADO)->where('calificado_at', '>=', $desde)->sum('puntos');
        $canjeados = (int) $empresa->canjes()->where('created_at', '>=', $desde)->sum('puntos');

        return max(0, $ganados - $canjeados);
    }

    /** [nivel, calificados, calificados para el siguiente nivel o null]. */
    public function nivel(Model $empresa): array
    {
        $n = $empresa->referidos()->where('estado', Referido::CALIFICADO)->count();
        $umbrales = array_keys(self::NIVELES);
        foreach ($umbrales as $i => $u) {
            if ($n >= $u) {
                return ['nivel' => self::NIVELES[$u], 'calificados' => $n, 'siguiente' => $i > 0 ? $umbrales[$i - 1] : null];
            }
        }

        return ['nivel' => 'Nuevo', 'calificados' => $n, 'siguiente' => 1];
    }

    public function invitar(Model $empresa, array $d, User $user): Referido
    {
        $nombre = trim($d['nombre']);
        if (Referido::whereRaw('LOWER(nombre) = ?', [mb_strtolower($nombre)])->exists()
            || Comprador::whereRaw('LOWER(razon_social) = ?', [mb_strtolower($nombre)])->exists()
            || Fabricante::whereRaw('LOWER(razon_social) = ?', [mb_strtolower($nombre)])->exists()) {
            // E31: mensaje neutro, para no revelar qué empresas usan la plataforma.
            throw ValidationException::withMessages(['nombre' => 'No es posible registrar esta recomendación. Revisa el nombre o recomienda otra empresa.']);
        }
        if (mb_strtolower($nombre) === mb_strtolower($empresa->razon_social)) {
            throw ValidationException::withMessages(['nombre' => 'No puedes recomendar a tu propia empresa.']);
        }
        $r = $empresa->referidos()->create(['nombre' => $nombre, 'tipo' => $d['tipo'], 'contacto' => $d['contacto'] ?? null, 'estado' => Referido::INVITADO]);
        $this->bitacora->registrar("Recomendó a «{$nombre}» ({$r->tipo})", 'Referidos', $r);
        $this->notificaciones->aModulo('referidos', "Nuevo referido «{$nombre}» recomendado por {$empresa->razon_social}", '/referidos');

        return $r;
    }

    /** Registro con código: crea el referido en "Registrado" ligado a la empresa nueva (o liga uno invitado con el mismo nombre). */
    public function registrarConCodigo(?string $codigo, Model $nueva): ?Referido
    {
        if (! $codigo) {
            return null;
        }
        $referente = Comprador::where('codigo_referido', $codigo)->first() ?? Fabricante::where('codigo_referido', $codigo)->first();
        if (! $referente || $referente->is($nueva)) {
            return null;
        }
        $tipo = $nueva instanceof Comprador ? 'Comprador' : 'Fabricante';
        $r = $referente->referidos()->where('estado', Referido::INVITADO)->whereRaw('LOWER(nombre) = ?', [mb_strtolower($nueva->razon_social)])->first()
            ?? $referente->referidos()->make(['nombre' => $nueva->razon_social, 'tipo' => $tipo, 'contacto' => null]);
        $r->fill(['estado' => Referido::REGISTRADO, 'empresa_type' => $nueva->getMorphClass(), 'empresa_id' => $nueva->id])->save();
        $this->bitacora->registrar("«{$nueva->razon_social}» se registró con el código de {$referente->razon_social}", 'Referidos', $r);

        return $r;
    }

    public function avanzar(Referido $r, string $estado): Referido
    {
        if (! in_array($estado, Referido::TRANSICIONES[$r->estado] ?? [], true)) {
            throw ValidationException::withMessages(['estado' => "El referido está «{$r->estado}»."]);
        }
        $datos = ['estado' => $estado];
        if ($estado === Referido::CALIFICADO) {
            $datos += ['puntos' => $this->puntosPorTipo($r->tipo), 'calificado_at' => now()];
        }
        $r->update($datos);
        $this->bitacora->registrar("Referido «{$r->nombre}» → {$estado}".($estado === Referido::CALIFICADO ? " (+{$r->puntos} pts a {$r->referente->razon_social})" : ''), 'Referidos', $r);
        if (in_array($estado, [Referido::CALIFICADO, Referido::RECHAZADO], true)) {
            $texto = $estado === Referido::CALIFICADO ? "Ganaste {$r->puntos} puntos: «{$r->nombre}» quedó calificado." : "La recomendación de «{$r->nombre}» no fue aprobada.";
            $this->notificaciones->enviar($r->referente->usuarios()->get(), 'novedades', $texto, '/recomienda-y-gana');
        }

        return $r;
    }

    public function canjear(Model $empresa, Premio $premio, User $user): Canje
    {
        $tipo = $empresa instanceof Comprador ? 'comprador' : 'fabricante';
        if (! $premio->activo || ! $premio->aplicaA($tipo)) {
            throw ValidationException::withMessages(['premio_id' => 'Este premio no está disponible para tu cuenta.']);
        }

        return DB::transaction(function () use ($empresa, $premio, $user, $tipo) {
            $empresa = $empresa::whereKey($empresa->id)->lockForUpdate()->first();
            $disponibles = $this->puntos($empresa);
            if ($disponibles < $premio->puntos) {
                throw ValidationException::withMessages(['premio_id' => 'Te faltan '.($premio->puntos - $disponibles).' puntos para este premio.']);
            }
            $hasta = null;
            if ($premio->tipo === 'upgrade') {
                if ($empresa->premio_hasta && $empresa->premio_hasta->gte(today())) {
                    // Ya tiene un premio activo: se extiende, no sube dos niveles.
                    $hasta = $empresa->premio_hasta->copy()->addMonths($premio->meses);
                } else {
                    $siguiente = Plan::deTipo($tipo)->where('orden', '>', $empresa->plan->orden)->orderBy('orden')->first()
                        ?? throw ValidationException::withMessages(['premio_id' => 'Ya tienes el plan más alto. Elige otro premio.']);
                    $hasta = today()->addMonths($premio->meses);
                    $empresa->plan_base_id = $empresa->plan_id;
                    $empresa->plan_id = $siguiente->id;
                }
                $empresa->premio_hasta = $hasta;
                $empresa->save();
            } else {
                $hasta = today()->addDays($premio->dias ?? 30);
            }
            $c = $empresa->canjes()->create(['premio_id' => $premio->id, 'premio_nombre' => $premio->nombre, 'puntos' => $premio->puntos,
                'estado' => Canje::APLICADO, 'vigente_hasta' => $hasta, 'user_id' => $user->id]);
            $this->bitacora->registrar("Premio por referidos aplicado a {$empresa->razon_social}: {$premio->nombre}", 'Referidos', $c);

            return $c;
        });
    }

    /** Tarea diaria: devuelve el plan base al vencer el premio y marca los canjes vencidos. */
    public function vencerPremios(): int
    {
        $n = 0;
        foreach ([Comprador::class, Fabricante::class] as $clase) {
            $clase::whereNotNull('premio_hasta')->where('premio_hasta', '<', today())->get()->each(function ($e) use (&$n) {
                $base = $e->planBase;
                $e->update(['plan_id' => $e->plan_base_id ?? $e->plan_id, 'plan_base_id' => null, 'premio_hasta' => null]);
                $this->bitacora->registrar("Venció el premio de {$e->razon_social}: vuelve al plan ".($base?->nombre ?? 'base'), 'Referidos', $e);
                $this->notificaciones->enviar($e->usuarios()->get(), 'novedades', 'Tu premio de plan superior venció. Volviste a tu plan '.($base?->nombre ?? 'anterior').'.', '/mi-membresia');
                $n++;
            });
        }
        Canje::where('estado', Canje::APLICADO)->whereNotNull('vigente_hasta')->where('vigente_hasta', '<', today())->update(['estado' => Canje::VENCIDO]);

        return $n;
    }
}
