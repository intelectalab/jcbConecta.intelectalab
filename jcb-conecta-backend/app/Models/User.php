<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\RegistraAutor;
use App\Notifications\EnlaceContrasena;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use BorradoLogicoEnCascada, HasApiTokens, Notifiable, RegistraAutor;

    protected $fillable = ['name', 'email', 'password', 'rol_id', 'comprador_id', 'fabricante_id', 'activo'];

    protected $hidden = ['password', 'remember_token', 'two_factor_secret'];

    /** @var array<int, string> */
    protected array $relacionesEnCascada = [];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'activo' => 'boolean',
            'two_factor_secret' => 'encrypted',
            'two_factor_confirmado_at' => 'datetime',
            'whatsapp_aceptado_at' => 'datetime',
            'ultimo_acceso_at' => 'datetime',
        ];
    }

    /** Un usuario de una empresa eliminada vuelve al restaurar la empresa, no solo (P-79). */
    public function motivoNoRestaurable(): ?string
    {
        if ($this->comprador_id && Comprador::onlyTrashed()->whereKey($this->comprador_id)->exists()) {
            return 'Su empresa está eliminada: restaura el comprador en «Compradores» y vuelve con sus usuarios.';
        }
        if ($this->fabricante_id && Fabricante::onlyTrashed()->whereKey($this->fabricante_id)->exists()) {
            return 'Su empresa está eliminada: restaura el fabricante en «Fabricantes» y vuelve con sus usuarios.';
        }

        return null;
    }

    public function rol(): BelongsTo
    {
        return $this->belongsTo(Rol::class);
    }

    public function comprador(): BelongsTo
    {
        return $this->belongsTo(Comprador::class);
    }

    public function fabricante(): BelongsTo
    {
        return $this->belongsTo(Fabricante::class);
    }

    /** Empresa del usuario (comprador o fabricante); null para el personal de JCB. */
    public function empresa(): Comprador|Fabricante|null
    {
        return $this->comprador_id ? $this->comprador : ($this->fabricante_id ? $this->fabricante : null);
    }

    public function notificaciones(): HasMany
    {
        return $this->hasMany(Notificacion::class);
    }

    public function preferenciasNotificacion(): HasMany
    {
        return $this->hasMany(PreferenciaNotificacion::class);
    }

    public function consentimientos(): HasMany
    {
        return $this->hasMany(Consentimiento::class);
    }

    public function scopeInternos(Builder $query): Builder
    {
        return $query->whereHas('rol', fn ($q) => $q->where('tipo', Rol::TIPO_INTERNO));
    }

    public function esInterno(): bool
    {
        return (bool) $this->rol?->esInterno();
    }

    public function esAdministrador(): bool
    {
        return $this->rol?->clave === Rol::ADMINISTRADOR;
    }

    /** Los usuarios internos siempre usan verificación en dos pasos, salvo las cuentas de prueba exceptuadas (D-24). */
    public function requiereDosPasos(): bool
    {
        if ($this->dosPasosExceptuado()) {
            return false;
        }

        return $this->esInterno() || $this->two_factor_confirmado_at !== null;
    }

    /** D-24: cuenta de prueba compartida, listada en DOS_PASOS_EXCEPTUADOS. */
    public function dosPasosExceptuado(): bool
    {
        return in_array(mb_strtolower((string) $this->email), config('jcb.seguridad.dos_pasos_exceptuados', []), true);
    }

    /** El personal de JCB no puede desactivar la verificación, salvo las cuentas exceptuadas. */
    public function dosPasosObligatorio(): bool
    {
        return $this->esInterno() && ! $this->dosPasosExceptuado();
    }

    public function puedeUsarModulo(string $clave): bool
    {
        return $this->rol !== null && in_array($clave, $this->modulosPermitidos(), true);
    }

    /** P-47: nivel del usuario en el módulo (ver, editar o aprobar); null si no lo puede usar. */
    public function nivelEn(string $clave): ?string
    {
        return $this->nivelesPermitidos()[$clave] ?? null;
    }

    /** P-47: ¿puede usar el módulo con al menos ese nivel? */
    public function puede(string $clave, string $nivel): bool
    {
        return Rol::alcanza($this->nivelEn($clave), $nivel);
    }

    /**
     * Módulos que el usuario puede usar: los de su rol; si es un fabricante aún no aprobado,
     * solo los necesarios para completar su expediente (E3).
     */
    public function modulosPermitidos(): array
    {
        return array_keys($this->nivelesPermitidos());
    }

    /** Módulos que el usuario puede usar con su nivel: [clave => ver|editar|aprobar]. */
    public function nivelesPermitidos(): array
    {
        $niveles = $this->rol?->nivelesModulos() ?? [];
        $empresa = $this->empresa();
        if ($empresa instanceof Fabricante && ! $empresa->estaHabilitada()) {
            return array_intersect_key($niveles, array_flip(Fabricante::MODULOS_SIN_APROBAR));
        }

        return $niveles;
    }

    public function sendPasswordResetNotification($token): void
    {
        $this->notify(new EnlaceContrasena($token, EnlaceContrasena::RECUPERAR));
    }
}
