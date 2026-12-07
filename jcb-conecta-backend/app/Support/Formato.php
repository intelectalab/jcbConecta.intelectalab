<?php

namespace App\Support;

/**
 * Formato único de montos y cantidades en avisos, bitácora, mensajes y PDF (regla 7, E25).
 * Es el mismo que usa el frontend (es-PE): US$ 12,500.00 y 10,000 u.
 */
final class Formato
{
    public static function monto(float|string|null $valor): string
    {
        return $valor === null || $valor === '' ? '—' : 'US$ '.number_format((float) $valor, 2, '.', ',');
    }

    public static function numero(float|int|string|null $valor, int $decimales = 0): string
    {
        return $valor === null || $valor === '' ? '—' : number_format((float) $valor, $decimales, '.', ',');
    }
}
