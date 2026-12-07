<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TicketMensaje extends Model
{
    protected $table = 'ticket_mensajes';

    protected $fillable = ['ticket_id', 'user_id', 'de_jcb', 'mensaje'];

    protected function casts(): array
    {
        return ['de_jcb' => 'boolean'];
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
