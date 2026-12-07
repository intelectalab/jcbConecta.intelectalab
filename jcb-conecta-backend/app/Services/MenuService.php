<?php

namespace App\Services;

use App\Models\User;

class MenuService
{
    /**
     * Menú lateral del usuario según su rol: secciones con sus módulos, en orden.
     * El frontend arma sus rutas a partir de esta respuesta.
     */
    public function para(User $user): array
    {
        if (! $user->rol) {
            return ['secciones' => [], 'inicio' => null];
        }

        $modulos = $user->rol->modulos()
            ->where('modulos.activo', true)
            ->whereIn('modulos.clave', $user->modulosPermitidos())
            ->orderBy('rol_modulo.orden_seccion')->orderBy('rol_modulo.orden')
            ->get();

        $secciones = $modulos->groupBy(fn ($m) => $m->pivot->seccion)
            ->map(fn ($items, $seccion) => [
                'seccion' => $seccion,
                'items' => $items->map(fn ($m) => [
                    'clave' => $m->clave,
                    'titulo' => $m->pivot->titulo ?: $m->nombre,
                    'ruta' => $m->ruta,
                    'icono' => $m->icono,
                ])->values(),
            ])->values();

        return ['secciones' => $secciones, 'inicio' => $modulos->first()?->ruta];
    }
}
