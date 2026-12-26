<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/** D-37 (V10): enlace temporal para pagar la membresía. Solo se guarda la huella del token. */
class EnlacePago extends Model
{
    protected $table = 'enlaces_pago';

    protected $fillable = ['token_hash', 'empresa_type', 'empresa_id', 'plan_id', 'meses', 'expira_at', 'usado_at', 'anulado_at', 'cobro_id', 'creado_por'];

    protected $hidden = ['token_hash'];

    protected function casts(): array
    {
        return ['meses' => 'integer', 'expira_at' => 'datetime', 'usado_at' => 'datetime', 'anulado_at' => 'datetime'];
    }

    public function empresa(): MorphTo
    {
        return $this->morphTo();
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(Plan::class);
    }
}
