<?php

namespace App\Support;

use App\Services\ConfiguracionService;

/**
 * Regla 7: los precios se guardan como se ingresaron junto con el indicador "incluye impuesto",
 * y se calculan y muestran siempre sin impuesto con la tasa configurada (impuesto_tasa).
 */
final class Impuesto
{
    public static function tasa(): float
    {
        return (float) app(ConfiguracionService::class)->valor('impuesto_tasa', 0);
    }

    /** Precio sin impuesto. La tasa se puede pasar si ya se leyó (por ejemplo, al recorrer un catálogo). */
    public static function sinImpuesto(float|string|null $precio, ?bool $incluye, ?float $tasa = null): ?float
    {
        if ($precio === null) {
            return null;
        }

        return $incluye ? round((float) $precio / (1 + ($tasa ?? self::tasa()) / 100), 2) : round((float) $precio, 2);
    }
}
