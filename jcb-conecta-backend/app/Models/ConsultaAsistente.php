<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/** Pregunta hecha al asistente, con la respuesta dada, si sirvió y su derivación a un ticket (D-16, D-17). */
class ConsultaAsistente extends Model
{
    protected $table = 'consultas_asistente';

    protected $fillable = ['user_id', 'empresa_type', 'empresa_id', 'pregunta', 'conocimiento_id', 'util', 'ticket_id'];

    protected function casts(): array
    {
        return ['util' => 'boolean'];
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function empresa(): MorphTo
    {
        return $this->morphTo();
    }

    public function conocimiento(): BelongsTo
    {
        return $this->belongsTo(Conocimiento::class)->withTrashed();
    }

    public function ticket(): BelongsTo
    {
        return $this->belongsTo(Ticket::class);
    }
}
