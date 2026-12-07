<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Comunicado de JCB a compradores, fabricantes o toda la red (solo cuentas activas, P-39). */
class Comunicado extends Model
{
    use BorradoLogicoEnCascada;

    public const AUDIENCIAS = ['Todos', 'Compradores', 'Fabricantes'];

    protected $table = 'comunicados';

    protected $fillable = ['audiencia', 'titulo', 'mensaje', 'cuentas', 'user_id'];

    public function autor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** Un comunicado enviado no se puede retirar de las bandejas. */
    public function motivoNoBorrable(): ?string
    {
        return 'Los comunicados enviados no se pueden eliminar.';
    }
}
