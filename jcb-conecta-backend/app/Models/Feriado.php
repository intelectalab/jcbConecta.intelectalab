<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\RegistraAutor;
use Illuminate\Database\Eloquent\Model;

/** Feriado nacional: no cuenta como día hábil en los plazos de los casos (P-60). */
class Feriado extends Model
{
    use BorradoLogicoEnCascada, RegistraAutor;

    protected $table = 'feriados';

    protected array $relacionesEnCascada = [];

    protected $fillable = ['fecha', 'descripcion'];

    protected function casts(): array
    {
        return ['fecha' => 'date'];
    }

    public function getTituloPapeleraAttribute(): string
    {
        return $this->fecha->format('d/m/Y').' · '.$this->descripcion;
    }

    /** E33: no se restaura si ya hay otro feriado vigente en la misma fecha. */
    public function motivoNoRestaurable(): ?string
    {
        return static::whereDate('fecha', $this->fecha)->whereKeyNot($this->id)->exists() ? 'Ya hay un feriado vigente en esa fecha.' : null;
    }
}
