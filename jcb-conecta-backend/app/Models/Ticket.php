<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/** Ticket de soporte: lo abre un usuario y lo atiende JCB. */
class Ticket extends Model
{
    use BorradoLogicoEnCascada;

    public const ABIERTO = 'Abierto';
    public const RESPONDIDO = 'Respondido';
    public const CERRADO = 'Cerrado';
    public const ESTADOS = [self::ABIERTO, self::RESPONDIDO, self::CERRADO];

    /** D-27: a qué área va el ticket y su prioridad. */
    public const AREAS = ['Soporte técnico', 'Órdenes y envíos', 'Pagos y membresía', 'Mi cuenta', 'Otra consulta'];
    public const PRIORIDADES = ['Baja', 'Media', 'Alta'];

    protected $table = 'tickets';

    protected $fillable = ['codigo', 'user_id', 'empresa_type', 'empresa_id', 'asunto', 'area', 'prioridad', 'orden_id', 'estado'];

    protected array $relacionesEnCascada = [];

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function empresa(): MorphTo
    {
        return $this->morphTo();
    }

    public function orden(): BelongsTo
    {
        return $this->belongsTo(Orden::class);
    }

    public function mensajes(): HasMany
    {
        return $this->hasMany(TicketMensaje::class)->orderBy('id');
    }
}
