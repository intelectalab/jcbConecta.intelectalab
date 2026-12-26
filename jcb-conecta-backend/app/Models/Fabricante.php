<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\EsEmpresa;
use App\Models\Concerns\RegistraAutor;
use App\Support\Formato;
use App\Support\Reglas;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Fabricante extends Model
{
    use BorradoLogicoEnCascada, EsEmpresa, RegistraAutor;

    /** Catálogo único de estados (etiquetas del prototipo + Rechazado, aprobado en P-11). */
    public const INVITADO = 'Invitado';

    public const EN_REVISION = 'En revisión';

    public const APROBADO = 'Aprobado';

    public const SUSPENDIDO = 'Suspendido';

    public const RECHAZADO = 'Rechazado';

    public const ESTADOS = [self::APROBADO, self::EN_REVISION, self::INVITADO, self::SUSPENDIDO, self::RECHAZADO];

    /** Estados con acceso: Aprobado (completo) y En revisión (solo Mi verificación y Mi cuenta). */
    public const ESTADOS_CON_ACCESO = [self::APROBADO, self::EN_REVISION];

    /** Módulos que puede usar un fabricante aún no aprobado, para completar su expediente (E3). */
    public const MODULOS_SIN_APROBAR = ['verificacion', 'cuenta'];

    /** Reglas para aprobar (Evaluación de fabricantes). */

    /** Transiciones permitidas: estado actual => estados a los que puede pasar. */
    public const TRANSICIONES = [
        self::INVITADO => [self::EN_REVISION],
        self::EN_REVISION => [self::APROBADO, self::EN_REVISION, self::RECHAZADO],
        self::APROBADO => [self::SUSPENDIDO],
        self::SUSPENDIDO => [self::APROBADO],
        self::RECHAZADO => [self::EN_REVISION],
    ];

    protected $table = 'fabricantes';

    protected $fillable = ['razon_social', 'ruc', 'rubro', 'punto_produccion', 'ciudad', 'contacto', ...self::PERSONA, 'contacto_cargo', 'correo', 'telefono',
        'banco', 'cuenta_titular', 'cuenta_numero', 'cuenta_cci', 'cuenta_moneda', 'cuenta_detracciones',
        'plan_id', 'plan_base_id', 'premio_hasta', 'plan_hasta', 'estado', 'fecha_alta'];

    /** D-26: la cuenta bancaria solo la ven el propio fabricante y JCB; nunca sale al serializar el modelo. */
    public const CUENTA = ['banco', 'cuenta_titular', 'cuenta_numero', 'cuenta_cci', 'cuenta_moneda', 'cuenta_detracciones'];

    /** D-32: datos personales de quien representa a la empresa. Solo los ven la propia empresa y JCB. */
    public const PERSONA = ['contacto_nombres', 'contacto_apellidos', 'contacto_pais', 'contacto_tipo_documento', 'contacto_documento'];

    protected $hidden = [...self::CUENTA, ...self::PERSONA];

    protected array $relacionesEnCascada = ['documentos', 'usuarios', 'evaluaciones'];

    protected function casts(): array
    {
        return ['fecha_alta' => 'date', 'premio_hasta' => 'date', 'plan_hasta' => 'date'];
    }

    public function evaluaciones(): HasMany
    {
        return $this->hasMany(FabricanteEvaluacion::class);
    }

    public function productos(): HasMany
    {
        return $this->hasMany(Producto::class);
    }

    public function invitaciones(): HasMany
    {
        return $this->hasMany(Invitacion::class);
    }

    public function llaveUsuario(): string
    {
        return 'fabricante_id';
    }

    public function tipoEmpresa(): string
    {
        return 'fabricante';
    }

    public function estaHabilitada(): bool
    {
        return $this->estado === self::APROBADO;
    }

    public function puedePasarA(string $estado): bool
    {
        return in_array($estado, self::TRANSICIONES[$this->estado] ?? [], true);
    }

    /**
     * Motivo por el que aún no se puede aprobar (regla de la Evaluación de fabricantes):
     * documentos verificados y puntaje promedio mínimos (Configuración > Reglas de operación). Null si cumple.
     */
    public function motivoNoAprobable(): ?string
    {
        if ($faltan = $this->obligatoriosSinVerificar()) {
            return 'Falta verificar: '.implode(', ', $faltan).'.';
        }
        $minimos = (int) Reglas::valor('aprobacion_documentos_minimos');
        if ($this->documentosVerificados() < $minimos) {
            return "Para aprobar se requieren al menos {$minimos} documentos verificados.";
        }
        $promedio = $this->puntajePromedio();
        if ($promedio === null || $this->evaluaciones()->count() < EvaluacionCriterio::count()) {
            return 'Evalúa los 4 criterios antes de aprobar.';
        }
        $puntaje = (float) Reglas::valor('aprobacion_puntaje_minimo');
        if ($promedio < $puntaje) {
            return 'El puntaje promedio debe ser de al menos '.Formato::numero($puntaje, 1).'.';
        }

        return null;
    }

    public function documentosVerificados(): int
    {
        return $this->documentos()->where('estado', EmpresaDocumento::VERIFICADO)->distinct('tipo_documento_id')->count('tipo_documento_id');
    }

    /** Promedio de los criterios evaluados (null si aún no se evalúa ninguno). */
    public function puntajePromedio(): ?float
    {
        $prom = $this->evaluaciones()->avg('puntaje');

        return $prom === null ? null : round((float) $prom, 1);
    }
}
