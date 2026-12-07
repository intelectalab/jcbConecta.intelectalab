<?php

namespace App\Support;

use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\HeaderUtils;

/** E28: cabecera Content-Disposition válida para nombres con tildes o caracteres especiales (RFC 6266). */
final class Descarga
{
    public static function disposicion(?string $nombre, string $tipo = HeaderUtils::DISPOSITION_INLINE): string
    {
        $nombre = trim(str_replace(['/', '\\', "\r", "\n"], '-', (string) $nombre)) ?: 'archivo';
        $alterno = preg_replace('/[^\x20-\x7E]|[%"]/', '', Str::ascii($nombre)) ?: 'archivo';

        return HeaderUtils::makeDisposition($tipo, $nombre, $alterno);
    }

    /** Respuesta de un archivo privado: tipo real, nombre seguro y sin que el navegador adivine el tipo. */
    public static function archivo(string $ruta, ?string $mime, ?string $nombre): BinaryFileResponse
    {
        return response()->file($ruta, ['Content-Type' => $mime ?: 'application/octet-stream',
            'Content-Disposition' => self::disposicion($nombre), 'X-Content-Type-Options' => 'nosniff']);
    }
}
