<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\EsEmpresa;
use App\Models\Concerns\RegistraAutor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Comprador extends Model
{
    use BorradoLogicoEnCascada, EsEmpresa, RegistraAutor;

    /** Catálogo único de estados (etiquetas del prototipo). */
    public const PENDIENTE = 'Pendiente';

    public const ACTIVO = 'Activo';

    public const SUSPENDIDO = 'Suspendido';

    public const ESTADOS = [self::PENDIENTE, self::ACTIVO, self::SUSPENDIDO];

    /** Estados con acceso al sistema. */
    public const ESTADOS_CON_ACCESO = [self::ACTIVO];

    public const TRANSICIONES = [
        self::PENDIENTE => [self::ACTIVO],
        self::ACTIVO => [self::SUSPENDIDO],
        self::SUSPENDIDO => [self::ACTIVO],
    ];

    protected $table = 'compradores';

    protected $hidden = Fabricante::PERSONA;

    protected $fillable = ['razon_social', 'rubro', 'rif', 'pais', 'ciudad', 'direccion', 'contacto', ...Fabricante::PERSONA, 'contacto_cargo', 'correo', 'telefono', 'plan_id',
        'plan_base_id', 'premio_hasta', 'plan_hasta', 'estado', 'fecha_alta'];

    protected array $relacionesEnCascada = ['documentos', 'usuarios', 'direcciones'];

    protected function casts(): array
    {
        return ['fecha_alta' => 'date', 'premio_hasta' => 'date', 'plan_hasta' => 'date'];
    }

    public function favoritos(): BelongsToMany
    {
        return $this->belongsToMany(Producto::class, 'favoritos')->withTimestamps();
    }

    public function direcciones(): HasMany
    {
        return $this->hasMany(DireccionEntrega::class);
    }

    public function puedePasarA(string $estado): bool
    {
        return in_array($estado, self::TRANSICIONES[$this->estado] ?? [], true);
    }

    public function llaveUsuario(): string
    {
        return 'comprador_id';
    }

    public function tipoEmpresa(): string
    {
        return 'comprador';
    }

    public function estaHabilitada(): bool
    {
        return $this->estado === self::ACTIVO;
    }
}
