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

    public function modulos(): BelongsToMany
    {
        return $this->belongsToMany(Modulo::class, 'rol_modulo')
            ->withPivot(['seccion', 'titulo', 'orden_seccion', 'orden'])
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
        return cache()->remember("rol:{$this->id}:modulos", 300, fn () => $this->modulos()
            ->where('modulos.activo', true)->pluck('modulos.clave')->all());
    }

    public static function olvidarPermisos(): void
    {
        foreach (static::pluck('id') as $id) {
            cache()->forget("rol:{$id}:modulos");
        }
    }
}
