<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Rol extends Model
{
    public const TIPO_INTERNO = 'interno';
    public const TIPO_COMPRADOR = 'comprador';
    public const TIPO_FABRICANTE = 'fabricante';

    public const ADMINISTRADOR = 'administrador';

    protected $table = 'roles';

    protected $fillable = ['clave', 'nombre', 'tipo', 'descripcion', 'orden'];

    /** P-47: niveles de permiso, de menor a mayor. */
    public const NIVELES = ['ver', 'editar', 'aprobar'];

    public function modulos(): BelongsToMany
    {
        return $this->belongsToMany(Modulo::class, 'rol_modulo')
            ->withPivot(['seccion', 'titulo', 'orden_seccion', 'orden', 'nivel'])
            ->withTimestamps();
    }

    public function usuarios(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function esInterno(): bool
    {
        return $this->tipo === self::TIPO_INTERNO;
    }

    /** Claves de los módulos activos que el rol puede usar. */
    public function clavesModulos(): array
    {
        return array_keys($this->nivelesModulos());
    }

    /** Módulos activos del rol con su nivel: [clave => ver|editar|aprobar]. El Administrador siempre aprueba. */
    public function nivelesModulos(): array
    {
        return cache()->remember("rol:{$this->id}:niveles", 300, fn () => $this->modulos()->where('modulos.activo', true)->get()
            ->mapWithKeys(fn (Modulo $m) => [$m->clave => $this->clave === self::ADMINISTRADOR ? 'aprobar' : ($m->pivot->nivel ?? 'editar')])
            ->all());
    }

    /** ¿El nivel alcanza el requerido? (aprobar incluye editar, y editar incluye ver). */
    public static function alcanza(?string $nivel, string $requerido): bool
    {
        return $nivel !== null && array_search($nivel, self::NIVELES, true) >= array_search($requerido, self::NIVELES, true);
    }

    public static function olvidarPermisos(): void
    {
        foreach (static::pluck('id') as $id) {
            cache()->forget("rol:{$id}:modulos");
            cache()->forget("rol:{$id}:niveles");
        }
    }
}
