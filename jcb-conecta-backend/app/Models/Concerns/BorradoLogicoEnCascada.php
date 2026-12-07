<?php

namespace App\Models\Concerns;

use App\Exceptions\RegistroNoBorrableException;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * Borrado lógico con cascada (regla 3).
 *
 * - Al borrar el registro padre, sus hijos (relaciones de $relacionesEnCascada) se borran con la misma fecha.
 * - Al restaurar el padre, vuelven solo los hijos que se borraron con esa misma fecha.
 * - motivoNoBorrable() permite impedir el borrado (por ejemplo, si el registro está en un documento cerrado).
 *
 * @property array<int, string> $relacionesEnCascada
 */
trait BorradoLogicoEnCascada
{
    use SoftDeletes;

    /** Fecha de borrado del padre, recordada para restaurar a los hijos. */
    protected ?Carbon $fechaBorradoCascada = null;

    public static function bootBorradoLogicoEnCascada(): void
    {
        static::deleting(function (Model $modelo) {
            if ($modelo->isForceDeleting()) {
                return;
            }
            $motivo = $modelo->motivoNoBorrable();
            if ($motivo !== null) {
                throw new RegistroNoBorrableException($motivo);
            }
            // Los hijos también deben poder borrarse; si alguno no puede, no se borra nada.
            foreach ($modelo->hijosEnCascada() as $hijo) {
                $motivoHijo = $hijo->motivoNoBorrable();
                if ($motivoHijo !== null) {
                    throw new RegistroNoBorrableException($motivoHijo);
                }
            }
        });

        static::deleted(function (Model $modelo) {
            if ($modelo->isForceDeleting()) {
                return;
            }
            $fecha = $modelo->{$modelo->getDeletedAtColumn()};
            foreach ($modelo->hijosEnCascada() as $hijo) {
                $hijo->borrarConFecha($fecha);
            }
        });

        static::restoring(function (Model $modelo) {
            $modelo->fechaBorradoCascada = $modelo->getOriginal($modelo->getDeletedAtColumn())
                ? Carbon::parse($modelo->getOriginal($modelo->getDeletedAtColumn()))
                : null;
        });

        static::restored(function (Model $modelo) {
            if ($modelo->fechaBorradoCascada === null) {
                return;
            }
            foreach ($modelo->relacionesEnCascada ?? [] as $relacion) {
                $modelo->{$relacion}()->onlyTrashed()
                    ->where($modelo->{$relacion}()->getRelated()->getQualifiedDeletedAtColumn(), $modelo->fechaBorradoCascada)
                    ->get()
                    ->each(fn (Model $hijo) => $hijo->restore());
            }
        });
    }

    /** Motivo por el que el registro no se puede borrar, o null si se puede. */
    public function motivoNoBorrable(): ?string
    {
        return null;
    }

    /** @return iterable<Model> */
    protected function hijosEnCascada(): iterable
    {
        foreach ($this->relacionesEnCascada ?? [] as $relacion) {
            foreach ($this->{$relacion}()->get() as $hijo) {
                yield $hijo;
            }
        }
    }

    /** Borra este registro (y su cascada) con una fecha dada, para que coincida con la del padre. */
    public function borrarConFecha(Carbon|string $fecha): void
    {
        $columna = $this->getDeletedAtColumn();
        $this->{$columna} = $fecha;
        $this->saveQuietly();
        foreach ($this->hijosEnCascada() as $hijo) {
            $hijo->borrarConFecha($fecha);
        }
    }
}
