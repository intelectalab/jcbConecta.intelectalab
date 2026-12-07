<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Papelera: lista y restaura registros con borrado lógico (regla 3). */
class PapeleraService
{
    public function __construct(private readonly BitacoraService $bitacora) {}

    /** Entidades registradas que el usuario puede ver (según el módulo de cada una). */
    public function entidades(User $user): array
    {
        return collect(config('papelera'))
            ->filter(fn ($e) => $user->puedeUsarModulo($e['modulo']))
            ->map(fn ($e, $clave) => ['clave' => $clave, 'etiqueta' => $e['etiqueta']])
            ->values()->all();
    }

    public function listar(User $user, string $entidad, ?string $texto, int $porPagina = 20): LengthAwarePaginator
    {
        $def = $this->definicion($user, $entidad);

        return $def['modelo']::onlyTrashed()->with($def['con'] ?? [])
            ->when($texto, function ($q) use ($def, $texto) {
                $buscar = $def['buscar'] ?? $def['titulo'];
                if (str_contains($buscar, '.')) {
                    [$relacion, $columna] = explode('.', $buscar, 2);

                    return $q->whereHas($relacion, fn ($r) => $r->withoutGlobalScopes()->where($columna, 'like', "%{$texto}%"));
                }

                return $q->where($buscar, 'like', "%{$texto}%");
            })
            ->orderByDesc('deleted_at')
            ->paginate($porPagina)
            ->through(fn (Model $m) => [
                'id' => $m->getKey(),
                'titulo' => $m->{$def['titulo']},
                'detalle' => isset($def['detalle']) ? $m->{$def['detalle']} : null,
                'borrado_at' => $m->deleted_at,
            ]);
    }

    public function restaurar(User $user, string $entidad, int $id): Model
    {
        $def = $this->definicion($user, $entidad);
        $registro = $def['modelo']::onlyTrashed()->findOrFail($id);
        if (method_exists($registro, 'motivoNoRestaurable') && ($motivo = $registro->motivoNoRestaurable())) {
            throw ValidationException::withMessages(['id' => $motivo]);
        }
        $registro->restore();
        $this->bitacora->registrar("Restauró de la papelera: {$def['etiqueta']} «{$registro->{$def['titulo']}}»", 'Papelera', $registro);

        return $registro;
    }

    private function definicion(User $user, string $entidad): array
    {
        $def = config("papelera.{$entidad}");
        if (! $def) {
            throw new NotFoundHttpException('La entidad no existe en la papelera.');
        }
        if (! $user->puedeUsarModulo($def['modulo'])) {
            throw new AccessDeniedHttpException('No tienes permiso para ver esta parte de la papelera.');
        }

        return $def;
    }
}
