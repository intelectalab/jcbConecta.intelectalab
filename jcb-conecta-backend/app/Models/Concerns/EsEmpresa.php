<?php

namespace App\Models\Concerns;

use App\Models\EmpresaDocumento;
use App\Models\Plan;
use App\Models\SolicitudPlan;
use App\Models\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;

/** Partes comunes de compradores y fabricantes. */
trait EsEmpresa
{
    /** Toda empresa nueva recibe su código para "Recomienda y gana". */
    public static function bootEsEmpresa(): void
    {
        static::creating(function ($e) {
            $e->codigo_referido ??= static::nuevoCodigoReferido($e instanceof \App\Models\Comprador ? 'C' : 'F');
        });

        // Regla 6 (E23): el acceso de los usuarios depende del estado de la empresa y se recalcula al cambiarlo.
        static::updated(function ($e) {
            if ($e->wasChanged('estado')) {
                $e->sincronizarAccesoUsuarios();
            }
        });
    }

    /** Habilita a los usuarios si el estado da acceso (ESTADOS_CON_ACCESO) o los bloquea y cierra sus sesiones. */
    public function sincronizarAccesoUsuarios(): void
    {
        $acceso = app(\App\Services\AccesoService::class);
        in_array($this->estado, static::ESTADOS_CON_ACCESO, true) ? $acceso->habilitarUsuariosDe($this) : $acceso->bloquearUsuariosDe($this);
    }

    public static function nuevoCodigoReferido(string $prefijo): string
    {
        do {
            $codigo = $prefijo.strtoupper(\Illuminate\Support\Str::random(7));
        } while (static::withTrashed()->where('codigo_referido', $codigo)->exists());

        return $codigo;
    }

    public function referidos(): MorphMany
    {
        return $this->morphMany(\App\Models\Referido::class, 'referente');
    }

    public function canjes(): MorphMany
    {
        return $this->morphMany(\App\Models\Canje::class, 'empresa');
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(Plan::class);
    }

    public function planBase(): BelongsTo
    {
        return $this->belongsTo(Plan::class, 'plan_base_id');
    }

    public function documentos(): MorphMany
    {
        return $this->morphMany(EmpresaDocumento::class, 'documentable');
    }

    public function solicitudesPlan(): MorphMany
    {
        return $this->morphMany(SolicitudPlan::class, 'empresa');
    }

    /** Cobros de membresía y de publicidad (F2-5). */
    public function cobros(): MorphMany
    {
        return $this->morphMany(\App\Models\Cobro::class, 'empresa');
    }

    public function usuarios(): HasMany
    {
        return $this->hasMany(User::class, $this->llaveUsuario());
    }

    abstract public function llaveUsuario(): string;

    abstract public function tipoEmpresa(): string;

    abstract public function estaHabilitada(): bool;
}
