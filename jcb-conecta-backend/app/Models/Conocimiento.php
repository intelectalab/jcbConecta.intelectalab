<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\RegistraAutor;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/** Entrada de la base de conocimiento del asistente de ayuda (F2-6, D-15). */
class Conocimiento extends Model
{
    use BorradoLogicoEnCascada, RegistraAutor;

    protected $table = 'conocimiento';

    protected $fillable = ['pregunta', 'palabras_clave', 'respuesta', 'aplica_a', 'activo', 'orden'];

    protected function casts(): array
    {
        return ['activo' => 'boolean', 'orden' => 'integer'];
    }

    /** Entradas activas para un tipo de usuario (comprador, fabricante o interno = todas). */
    public function scopePara(Builder $q, ?string $tipo): Builder
    {
        return $q->where('activo', true)->when($tipo, fn ($x) => $x->whereIn('aplica_a', [$tipo, 'ambos']));
    }
}
