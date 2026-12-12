<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Tipo de cambio US$ → S/ que registra Finanzas (P-44). El cobro en soles usa el último registrado. */
class TipoCambio extends Model
{
    protected $table = 'tipos_cambio';

    protected $fillable = ['fecha', 'valor', 'registrado_por'];

    protected function casts(): array
    {
        return ['fecha' => 'date', 'valor' => 'decimal:4'];
    }

    public static function vigente(): ?self
    {
        return static::where('fecha', '<=', today())->orderByDesc('fecha')->first();
    }

    public function registradoPor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'registrado_por');
    }
}
