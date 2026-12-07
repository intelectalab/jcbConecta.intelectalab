<?php

namespace App\Models;

use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ChatHilo extends Model
{
    use BorradoLogicoEnCascada;

    protected $table = 'chat_hilos';

    protected $fillable = ['comprador_id', 'fabricante_id', 'referencia_tipo', 'referencia_id', 'referencia', 'ultimo_mensaje_at'];

    protected array $relacionesEnCascada = ['mensajes'];

    protected function casts(): array
    {
        return ['ultimo_mensaje_at' => 'datetime'];
    }

    public function comprador(): BelongsTo
    {
        return $this->belongsTo(Comprador::class);
    }

    public function fabricante(): BelongsTo
    {
        return $this->belongsTo(Fabricante::class);
    }

    public function mensajes(): HasMany
    {
        return $this->hasMany(ChatMensaje::class, 'hilo_id')->orderBy('id');
    }
}
