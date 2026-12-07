<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Calificacion extends Model
{
    use BorradoLogicoEnCascada;

    protected $table = 'calificaciones';

    protected $fillable = ['orden_id', 'fabricante_id', 'comprador_id', 'estrellas', 'comentario'];

    protected function casts(): array
    {
        return ['estrellas' => 'integer'];
    }

    public function comprador(): BelongsTo
    {
        return $this->belongsTo(Comprador::class);
    }
}
