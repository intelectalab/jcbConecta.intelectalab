<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;

/** Recepción de la mercadería en el almacén de JCB (marca el hito 5, P-18). */
class Recepcion extends Model
{
    use BorradoLogicoEnCascada;

    public const CONFORME = 'Conforme';
    public const CON_OBSERVACIONES = 'Con observaciones';
    public const ESTADOS = [self::CONFORME, self::CON_OBSERVACIONES];

    protected $table = 'recepciones';

    protected $fillable = ['orden_id', 'fecha', 'bultos', 'peso_kg', 'estado', 'observaciones', 'registrado_por'];

    protected function casts(): array
    {
        return ['fecha' => 'date', 'peso_kg' => 'decimal:2', 'bultos' => 'integer'];
    }
}
