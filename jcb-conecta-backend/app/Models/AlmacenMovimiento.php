<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Movimiento de almacén: ingreso (con la recepción u otro ingreso) o salida a despacho. */
class AlmacenMovimiento extends Model
{
    use BorradoLogicoEnCascada;

    public const INGRESO = 'Ingreso';
    public const SALIDA = 'Salida a despacho';
    public const TIPOS = [self::INGRESO, self::SALIDA];

    protected $table = 'almacen_movimientos';

    protected $fillable = ['codigo', 'orden_id', 'tipo', 'cantidad', 'ubicacion_id', 'detalle', 'fecha', 'registrado_por'];

    protected function casts(): array
    {
        return ['cantidad' => 'integer', 'fecha' => 'date'];
    }

    public function orden(): BelongsTo
    {
        return $this->belongsTo(Orden::class);
    }

    public function ubicacion(): BelongsTo
    {
        return $this->belongsTo(Ubicacion::class);
    }

    /** Los movimientos son el registro de la mercadería: no se eliminan. */
    public function motivoNoBorrable(): ?string
    {
        return 'Los movimientos de almacén no se pueden eliminar.';
    }
}
