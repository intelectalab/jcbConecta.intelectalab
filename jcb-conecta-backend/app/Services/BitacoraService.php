<?php

namespace App\Services;

use App\Models\Bitacora;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Request;

class BitacoraService
{
    /** Registra una acción en la bitácora de auditoría. */
    public function registrar(string $accion, string $modulo, ?Model $entidad = null, ?User $usuario = null): Bitacora
    {
        $usuario ??= Auth::user();
        // V5 (D-29): lo que pasa al ver como otro usuario (por ejemplo, descargar un PDF) queda a nombre de quien mira.
        if (($t = VerComoService::activo($usuario)) && ($admin = User::find($t->visto_por))) {
            $accion .= " (viendo como {$usuario->name})";
            $usuario = $admin;
        }

        return Bitacora::create([
            'fecha' => now(),
            'user_id' => $usuario?->id,
            'usuario' => $usuario?->name ?? 'Sistema',
            'accion' => mb_substr($accion, 0, 500),
            'modulo' => $modulo,
            'entidad_tipo' => $entidad ? class_basename($entidad) : null,
            'entidad_id' => $entidad?->getKey(),
            'ip' => Request::ip(),
        ]);
    }

    /** Consulta de la pantalla Bitácora: filtro de texto sobre acción, usuario y módulo. */
    public function consulta(?string $texto): Builder
    {
        return Bitacora::query()
            ->when($texto, function (Builder $q) use ($texto) {
                $q->where(fn (Builder $w) => $w->where('accion', 'like', "%{$texto}%")
                    ->orWhere('usuario', 'like', "%{$texto}%")
                    ->orWhere('modulo', 'like', "%{$texto}%"));
            })
            ->orderByDesc('fecha')->orderByDesc('id');
    }
}
