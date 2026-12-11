<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

/** Recepción de la mercadería en el almacén de JCB (marca el hito 5, P-18). Cada recepción es un lote del Kardex (P-54). */
class Recepcion extends Model
{
    use BorradoLogicoEnCascada;

    public const CONFORME = 'Conforme';
    public const CON_OBSERVACIONES = 'Con observaciones';
    public const ESTADOS = [self::CONFORME, self::CON_OBSERVACIONES];

    protected $table = 'recepciones';

    protected $fillable = ['orden_id', 'lote', 'fecha', 'bultos', 'peso_kg', 'estado', 'observaciones', 'registrado_por'];

    protected function casts(): array
    {
        return ['fecha' => 'date', 'peso_kg' => 'decimal:2', 'bultos' => 'integer'];
    }

    public function orden(): BelongsTo
    {
        return $this->belongsTo(Orden::class);
    }

    public function inspeccion(): HasOne
    {
        return $this->hasOne(Inspeccion::class);
    }
}
