<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/** Canje de puntos por un premio (registro inmutable). */
class Canje extends Model
{
    public const APLICADO = 'Aplicado';
    public const VENCIDO = 'Vencido';

    protected $table = 'canjes';

    protected $fillable = ['empresa_type', 'empresa_id', 'premio_id', 'premio_nombre', 'puntos', 'estado', 'vigente_hasta', 'user_id'];

    protected function casts(): array
    {
        return ['puntos' => 'integer', 'vigente_hasta' => 'date'];
    }

    public function empresa(): MorphTo
    {
        return $this->morphTo();
    }

    public function premio(): BelongsTo
    {
        return $this->belongsTo(Premio::class)->withTrashed();
    }
}
