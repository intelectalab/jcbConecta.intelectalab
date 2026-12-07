<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Configuracion extends Model
{
    protected $table = 'configuracion';

    protected $fillable = ['valor', 'updated_by'];

    protected function casts(): array
    {
        return ['minimo' => 'float', 'maximo' => 'float'];
    }

    /** Valor convertido según su tipo. */
    public function valorTipado(): int|float|bool|string
    {
        return match ($this->tipo) {
            'entero' => (int) $this->valor,
            'decimal' => (float) $this->valor,
            'booleano' => (bool) (int) $this->valor,
            default => (string) $this->valor,
        };
    }
}
