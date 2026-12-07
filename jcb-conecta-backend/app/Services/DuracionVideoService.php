<?php

namespace App\Services;

use getID3;
use Illuminate\Http\UploadedFile;

/** Q2: lee la duración real de un video en el servidor (no se confía en el dato del navegador). */
class DuracionVideoService
{
    /** Segundos (redondeados hacia arriba) o null si el archivo no informa su duración. */
    public function segundos(UploadedFile $archivo): ?int
    {
        $info = (new getID3)->analyze($archivo->getRealPath());
        $s = $info['playtime_seconds'] ?? null;

        return is_numeric($s) && $s > 0 ? (int) ceil((float) $s) : null;
    }
}
