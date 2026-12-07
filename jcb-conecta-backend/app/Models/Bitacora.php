<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use LogicException;

/** Registro de auditoría: solo se inserta, nunca se modifica ni se borra. */
class Bitacora extends Model
{
    protected $table = 'bitacora';

    public $timestamps = false;

    protected $fillable = ['fecha', 'user_id', 'usuario', 'accion', 'modulo', 'entidad_tipo', 'entidad_id', 'ip'];

    protected function casts(): array
    {
        return ['fecha' => 'datetime'];
    }

    protected static function booted(): void
    {
        static::updating(fn () => throw new LogicException('La bitácora no se puede modificar.'));
        static::deleting(fn () => throw new LogicException('La bitácora no se puede borrar.'));
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
