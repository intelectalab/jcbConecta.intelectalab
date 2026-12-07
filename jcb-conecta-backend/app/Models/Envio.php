<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use App\Models\Concerns\RegistraAutor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Embalaje y ficha de envío de la orden. Su estado se calcula (catálogo único). */
class Envio extends Model
{
    use BorradoLogicoEnCascada, RegistraAutor;

    public const SIN_DATOS = 'Sin datos';
    public const EMBALADA = 'Embalada';
    public const EN_TRANSITO = 'En tránsito';
    public const ENTREGADA = 'Entregada';
    public const VIAS = ['Aérea', 'Marítima', 'Terrestre'];

    protected $table = 'envios';

    protected $fillable = ['orden_id', 'bultos', 'peso_kg', 'dimensiones', 'observaciones', 'foto_ruta', 'foto_mime', 'consignatario',
        'destino', 'ruta', 'via', 'transportista', 'guia', 'fecha_salida', 'fecha_entrega'];

    protected function casts(): array
    {
        return ['bultos' => 'integer', 'peso_kg' => 'decimal:2', 'fecha_salida' => 'date', 'fecha_entrega' => 'date'];
    }

    public function orden(): BelongsTo
    {
        return $this->belongsTo(Orden::class);
    }

    /** Estado del envío: Entregada con fecha de entrega, En tránsito con fecha de salida, si no Embalada. */
    public static function estadoDe(?self $e): string
    {
        return match (true) {
            $e === null => self::SIN_DATOS,
            $e->fecha_entrega !== null => self::ENTREGADA,
            $e->fecha_salida !== null => self::EN_TRANSITO,
            default => self::EMBALADA,
        };
    }

    public function motivoNoBorrable(): ?string
    {
        return $this->fecha_salida ? 'El envío ya salió: no se puede eliminar.' : null;
    }
}
