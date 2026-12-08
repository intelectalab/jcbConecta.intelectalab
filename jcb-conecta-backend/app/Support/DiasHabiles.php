<?php

namespace App\Support;

use App\Models\Feriado;
use Illuminate\Support\Carbon;

/** P-60: días hábiles = lunes a viernes sin los feriados registrados en Configuración. */
final class DiasHabiles
{
    /** Fecha que resulta de sumar N días hábiles a una fecha (el día de inicio no cuenta). */
    public static function sumar(Carbon $desde, int $dias): Carbon
    {
        $fecha = $desde->copy()->startOfDay();
        $feriados = Feriado::whereBetween('fecha', [$fecha->toDateString(), $fecha->copy()->addDays($dias * 2 + 30)->toDateString()])
            ->pluck('fecha')->map(fn ($f) => $f->toDateString())->flip();
        while ($dias > 0) {
            $fecha->addDay();
            if (! $fecha->isWeekend() && ! isset($feriados[$fecha->toDateString()])) {
                $dias--;
            }
        }

        return $fecha;
    }
}
