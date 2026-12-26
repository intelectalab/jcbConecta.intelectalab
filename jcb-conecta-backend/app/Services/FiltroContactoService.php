<?php

namespace App\Services;

use Illuminate\Validation\ValidationException;

/**
 * Filtro del chat protegido: detecta datos de contacto directo (teléfono, correo, canales externos, enlaces).
 * Se aplica al chat y a todo texto libre que vea la contraparte (P-36). Se activa en Configuración.
 * E59: detectar y ocultar usan la misma lista de reglas: lo que se retiene es exactamente lo que se oculta.
 */
class FiltroContactoService
{
    private const OCULTO = '[dato oculto]';

    private const FECHAS = '/\b\d{4}-\d{1,2}-\d{1,2}\b|\b\d{1,2}([\/.-])\d{1,2}\1(?:\d{4}|\d{2})\b/';

    private const DOMINIOS = 'com|net|org|info|biz|shop|store|online|pe|ve|co|gob|edu';

    /** También son palabras («la tela.me gusta»): solo cuentan como enlace si sigue una barra. */
    private const DOMINIOS_CON_RUTA = 'me|es|io|ly|app|site|link|gl|page';

    private const PROVEEDORES = 'gmail|hotmail|outlook|yahoo|icloud|proton(?:mail)?|live';

    private const NUMERO = '(?:cero|un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)';

    private const TELEFONO = '/(?<![\w,.])\+?\(?\d(?:[\s().-]*\d){7,}(?![\w])/u';

    /** Motivo => expresiones. El orden importa: primero los datos completos y al final las palabras sueltas. */
    private static function reglas(): array
    {
        $dominios = self::DOMINIOS;
        $conRuta = self::DOMINIOS_CON_RUTA;
        $proveedores = self::PROVEEDORES;
        $punto = '(?:\s*\.\s*|\s+(?:punto|dot)\s+|\s*[(\[]\s*(?:punto|dot|\.)\s*[)\]]\s*)';
        $arroba = '(?:\s*@\s*|\s+arroba\s+|\s*[(\[]\s*(?:at|arroba|@)\s*[)\]]\s*)';

        return [
            'Correo electrónico' => [
                // «una arroba de algodón» no es un correo: tras la arroba debe venir un dominio o un proveedor conocido.
                "/[\w.+-]+{$arroba}[\w-]+(?:{$punto}[\w-]+)*{$punto}(?:{$dominios})\b/iu",
                "/[\w.+-]+{$arroba}(?:{$proveedores})\b/iu",
                '/[\w.+-]+@[\w-]+\.[\w.]+/iu',
            ],
            'Enlace externo' => [
                '/(?:https?:\/\/|www\.)\S+/iu',
                "/(?<![\w@.])(?:[a-z0-9-]+\.)+(?:(?:{$dominios})\b(?:\/\S*)?|(?:{$conRuta})\/\S+)/iu",
            ],
            'Número de teléfono / WhatsApp' => [
                '/(?<!\w)'.self::NUMERO.'(?:[\s,.-]+(?:y\s+)?'.self::NUMERO.'){5,}(?!\w)/iu',
            ],
            'Canal de contacto externo' => [
                '/(?<!\w)(?:ll[aá]m(?:a|e)(?:me|nos)|escr[ií]b(?:e|a)(?:me|nos)\s+(?:al|a\s+mi|por))(?!\w)/iu',
                '/(?<!\w)(?:whats\s?app|wh?ats?ap+|[gw]u?[aá]t?sap+|wsp|wpp|telegram|instagram|insta|facebook|messenger|tik\s?tok)(?!\w)/iu',
            ],
        ];
    }

    public function __construct(private readonly ConfiguracionService $config) {}

    public function activo(): bool
    {
        return (bool) $this->config->valor('filtro_chat', true);
    }

    /** Motivo de retención o null si el texto no tiene datos de contacto. */
    public function detectar(?string $texto, bool $permitirNumeros = false): ?string
    {
        return $texto && $this->activo() ? $this->revisar($texto, $permitirNumeros)[0] : null;
    }

    /** Reemplaza teléfonos, correos, canales y enlaces por "[dato oculto]". */
    public function ocultar(string $texto): string
    {
        return $this->revisar($texto)[1];
    }

    /** @return array{0: ?string, 1: string} primer motivo encontrado y texto con los datos ocultos. */
    private function revisar(string $texto, bool $permitirNumeros = false): array
    {
        $motivo = null;
        foreach (self::reglas() as $nombre => $expresiones) {
            foreach ($expresiones as $regla) {
                $nuevo = preg_replace($regla, self::OCULTO, $texto, -1, $veces) ?? $texto;
                if ($veces && ! ($permitirNumeros && str_starts_with($nombre, 'Número'))) {
                    $motivo ??= $nombre;
                    $texto = $nuevo;
                }
            }
        }
        if (! $permitirNumeros) {
            // Las fechas se apartan con una marca para que no se unan a otros números ni se pierdan al ocultar.
            $fechas = [];
            $sinFechas = preg_replace_callback(self::FECHAS, function ($m) use (&$fechas) {
                $fechas[] = $m[0];

                return "\u{E000}".(count($fechas) - 1)."\u{E001}";
            }, $texto);
            $nuevo = preg_replace(self::TELEFONO, self::OCULTO, $sinFechas, -1, $veces) ?? $sinFechas;
            if ($veces) {
                $motivo ??= 'Número de teléfono / WhatsApp';
                $texto = preg_replace_callback('/\x{E000}(\d+)\x{E001}/u', fn ($m) => $fechas[(int) $m[1]], $nuevo);
            }
        }
        // «Escríbeme al 900…» son dos datos seguidos: queda una sola marca.
        $marca = preg_quote(self::OCULTO, '/');

        return [$motivo, preg_replace("/{$marca}(?:[\s,:.-]*{$marca})+/u", self::OCULTO, $texto)];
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
