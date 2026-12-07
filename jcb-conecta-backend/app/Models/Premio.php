<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;

/** Premio canjeable con puntos de referidos: plan superior temporal (upgrade) o beneficio. */
class Premio extends Model
{
    use BorradoLogicoEnCascada;

    protected $table = 'premios';

    protected $fillable = ['nombre', 'puntos', 'tipo', 'meses', 'dias', 'para', 'activo', 'orden'];

    protected function casts(): array
    {
        return ['puntos' => 'integer', 'meses' => 'integer', 'dias' => 'integer', 'activo' => 'boolean'];
    }

    /** ¿Lo puede canjear este tipo de empresa? ('comprador' | 'fabricante') */
    public function aplicaA(string $tipo): bool
    {
        return str_contains($this->para, $tipo === 'comprador' ? 'C' : 'F');
    }
}
