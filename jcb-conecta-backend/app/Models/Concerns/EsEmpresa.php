<?php

namespace App\Models\Concerns;

use App\Models\Canje;
use App\Models\Cobro;
use App\Models\Comprador;
use App\Models\EmpresaDocumento;
use App\Models\Plan;
use App\Models\Referido;
use App\Models\SolicitudPlan;
use App\Models\TipoDocumento;
use App\Models\User;
use App\Services\AccesoService;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Support\Str;

/** Partes comunes de compradores y fabricantes. */
trait EsEmpresa
{
    /** Toda empresa nueva recibe su código para "Recomienda y gana". */
    public static function bootEsEmpresa(): void
    {
        static::creating(function ($e) {
            $e->codigo_referido ??= static::nuevoCodigoReferido($e instanceof Comprador ? 'C' : 'F');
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
        $acceso = app(AccesoService::class);
        in_array($this->estado, static::ESTADOS_CON_ACCESO, true) ? $acceso->habilitarUsuariosDe($this) : $acceso->bloquearUsuariosDe($this);
    }

    public static function nuevoCodigoReferido(string $prefijo): string
    {
        do {
            $codigo = $prefijo.strtoupper(Str::random(7));
        } while (static::withTrashed()->where('codigo_referido', $codigo)->exists());

        return $codigo;
    }

    public function referidos(): MorphMany
    {
        return $this->morphMany(Referido::class, 'referente');
    }

    public function canjes(): MorphMany
    {
        return $this->morphMany(Canje::class, 'empresa');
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

    /**
     * E58: nombres de los documentos obligatorios que faltan verificar. No se exigen los que JCB empezó a pedir
     * después de que la empresa se registró.
     */
    public function obligatoriosSinVerificar(): array
    {
        $verificados = $this->documentos()->where('estado', EmpresaDocumento::VERIFICADO)->pluck('tipo_documento_id');

        return TipoDocumento::where('aplica_a', $this->tipoEmpresa())->where('obligatorio_registro', true)
            ->where(fn ($q) => $q->whereNull('created_at')->orWhere('created_at', '<=', $this->created_at))
            ->whereNotIn('id', $verificados)->orderBy('orden')->pluck('nombre')->all();
    }

    public function solicitudesPlan(): MorphMany
    {
        return $this->morphMany(SolicitudPlan::class, 'empresa');
    }

    /** Cobros de membresía y de publicidad (F2-5). */
    public function cobros(): MorphMany
    {
        return $this->morphMany(Cobro::class, 'empresa');
    }

    public function usuarios(): HasMany
    {
        return $this->hasMany(User::class, $this->llaveUsuario());
    }

    abstract public function llaveUsuario(): string;

    abstract public function tipoEmpresa(): string;

    abstract public function estaHabilitada(): bool;
}
