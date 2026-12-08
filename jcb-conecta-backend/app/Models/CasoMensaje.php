<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Mensaje de un caso, con una evidencia opcional (archivo privado). */
class CasoMensaje extends Model
{
    use BorradoLogicoEnCascada;

    protected $table = 'caso_mensajes';

    protected array $relacionesEnCascada = [];

    protected $fillable = ['caso_id', 'user_id', 'parte', 'texto', 'adjunto_ruta', 'adjunto_mime', 'adjunto_nombre'];

    public function caso(): BelongsTo
    {
        return $this->belongsTo(Caso::class);
    }

    public function autor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
