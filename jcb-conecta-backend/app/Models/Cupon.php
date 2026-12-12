<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\RegistraAutor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Cupón de descuento de membresía (P-46, D-9). */
class Cupon extends Model
{
    use BorradoLogicoEnCascada, RegistraAutor;

    protected $table = 'cupones';

    protected $fillable = ['codigo', 'descripcion', 'porcentaje', 'desde', 'hasta', 'usos_maximos', 'aplica_a', 'todos_los_cobros', 'activo'];

    protected function casts(): array
    {
        return ['porcentaje' => 'decimal:2', 'desde' => 'date', 'hasta' => 'date', 'usos_maximos' => 'integer',
            'todos_los_cobros' => 'boolean', 'activo' => 'boolean'];
    }

    public function cobros(): HasMany
    {
        return $this->hasMany(Cobro::class);
    }

    /** Cobros que cuentan como uso: Pendientes o Aprobados. */
    public function usos(): HasMany
    {
        return $this->cobros()->whereIn('estado', [Cobro::PENDIENTE, Cobro::APROBADO]);
    }

    /** Empresas distintas que lo usaron. */
    public function empresasQueLoUsaron(): int
    {
        return $this->usos()->distinct()->count(\Illuminate\Support\Facades\DB::raw("concat(empresa_type, '-', empresa_id)"));
    }

    /** Un cupón con usos no se borra: se desactiva (D-9). */
    public function motivoNoBorrable(): ?string
    {
        return $this->cobros()->exists() ? 'El cupón ya se usó: desactívalo en lugar de eliminarlo.' : null;
    }
}
