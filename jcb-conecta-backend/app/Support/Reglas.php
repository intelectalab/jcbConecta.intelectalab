<?php

namespace App\Support;

use App\Services\ConfiguracionService;

/**
 * Umbrales de negocio configurables (regla 5, E22): se editan en Configuración > Reglas de operación.
 * El valor por defecto es el del prototipo y solo se usa si el parámetro no existe.
 */
final class Reglas
{
    public const DEFECTOS = [
        'riesgo_dias_atraso' => 3, 'incidencia_horas' => 72, 'aprobacion_documentos_minimos' => 4, 'aprobacion_puntaje_minimo' => 3.0,
        'cotizacion_validez_dias' => 15, 'invitacion_dias' => 14, 'enlace_pago_dias' => 7, 'capacidad_umbral_alto' => 85, 'capacidad_umbral_medio' => 60,
        'contraoferta_descuento_sugerido' => 5.0, 'caso_plazo_reclamo' => 5, 'caso_plazo_devolucion' => 7, 'caso_plazo_cancelacion' => 3,
    ];

    public static function valor(string $clave): int|float
    {
        return app(ConfiguracionService::class)->valor($clave, self::DEFECTOS[$clave]);
    }

    /** Nivel de uso de capacidad: alto (rojo), medio (ámbar) o normal. */
    public static function nivelCapacidad(?int $uso): ?string
    {
        if ($uso === null) {
            return null;
        }

        return $uso > self::valor('capacidad_umbral_alto') ? 'alto' : ($uso > self::valor('capacidad_umbral_medio') ? 'medio' : 'normal');
    }
}
