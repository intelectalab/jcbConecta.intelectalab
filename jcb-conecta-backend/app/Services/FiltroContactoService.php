<?php

namespace App\Services;

use Illuminate\Validation\ValidationException;

/**
 * Filtro del chat protegido: detecta datos de contacto directo (teléfono, correo, canales externos, enlaces).
 * Se aplica al chat y a todo texto libre que vea la contraparte (P-36). Se activa en Configuración.
 */
class FiltroContactoService
{
    private const FECHAS = '/\b\d{4}-\d{1,2}-\d{1,2}\b|\b\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\b/';
    private const TELEFONO = '/\+?\d[\d\s().-]{7,}\d/';
    private const CORREO = '/[\w.+-]+@[\w-]+\.[\w.]+/i';
    private const CANAL = '/(whats\s?app|wsp|telegram|instagram|facebook|ll[aá]mame|escr[ií]beme al)/iu';
    private const ENLACE = '/(https?:\/\/|www\.)\S+/i';

    public function __construct(private readonly ConfiguracionService $config) {}

    public function activo(): bool
    {
        return (bool) $this->config->valor('filtro_chat', true);
    }

    /** Motivo de retención o null si el texto no tiene datos de contacto. */
    public function detectar(?string $texto, bool $permitirNumeros = false): ?string
    {
        if (! $texto || ! $this->activo()) {
            return null;
        }
        $sinFechas = preg_replace(self::FECHAS, ' ', $texto);
        if (! $permitirNumeros && preg_match_all(self::TELEFONO, $sinFechas, $m)) {
            foreach ($m[0] as $candidato) {
                // Un teléfono tiene al menos 8 dígitos; así no se confunde con cantidades o precios (1.250.000).
                if (strlen(preg_replace('/\D/', '', $candidato)) >= 8) {
                    return 'Número de teléfono / WhatsApp';
                }
            }
        }

        return match (true) {
            (bool) preg_match(self::CORREO, $texto) => 'Correo electrónico',
            (bool) preg_match(self::CANAL, $texto) => 'Canal de contacto externo',
            (bool) preg_match(self::ENLACE, $texto) => 'Enlace externo',
            default => null,
        };
    }

    /** Reemplaza teléfonos, correos y enlaces por "[dato oculto]". */
    public function ocultar(string $texto): string
    {
        $texto = preg_replace(self::CORREO, '[dato oculto]', $texto);
        $texto = preg_replace(self::ENLACE, '[dato oculto]', $texto);

        return preg_replace_callback(self::TELEFONO, fn ($m) => strlen(preg_replace('/\D/', '', $m[0])) >= 8 ? '[dato oculto]' : $m[0], $texto);
    }

    /**
     * Para textos de formularios: rechaza (en vez de retener) si contienen datos de contacto.
     * $permitirNumeros: para números de guía, que tienen muchos dígitos y no son teléfonos (solo revisa correos, canales y enlaces).
     */
    public function exigirSinContacto(array $campos, bool $permitirNumeros = false): void
    {
        $errores = [];
        foreach ($campos as $campo => $texto) {
            if ($motivo = $this->detectar($texto, $permitirNumeros)) {
                $errores[$campo] = "No incluyas datos de contacto directo ({$motivo}). Usa el chat protegido de la plataforma.";
            }
        }
        if ($errores) {
            throw ValidationException::withMessages($errores);
        }
    }
}
