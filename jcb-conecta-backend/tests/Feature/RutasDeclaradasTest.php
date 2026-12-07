<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Route;
use Tests\TestCase;

/** Cada ruta de la API debe tener nombre, estar en config/permisos_rutas.php y pasar por el middleware "permiso". */
class RutasDeclaradasTest extends TestCase
{
    public function test_todas_las_rutas_de_la_api_estan_declaradas(): void
    {
        $declaradas = config('permisos_rutas');
        $faltantes = [];
        $sinMiddleware = [];
        $nombres = [];

        foreach (Route::getRoutes() as $ruta) {
            if (! str_starts_with($ruta->uri(), 'api/')) {
                continue;
            }
            $nombre = $ruta->getName();
            $nombres[] = $nombre;
            if (! $nombre || ! array_key_exists($nombre, $declaradas)) {
                $faltantes[] = implode('|', $ruta->methods()).' '.$ruta->uri().' ('.($nombre ?: 'sin nombre').')';
            }
            if (! in_array('permiso', $ruta->gatherMiddleware(), true)) {
                $sinMiddleware[] = $ruta->uri();
            }
        }

        $this->assertSame([], $faltantes, "Rutas sin declarar en config/permisos_rutas.php:\n".implode("\n", $faltantes));
        $this->assertSame([], $sinMiddleware, "Rutas sin middleware 'permiso':\n".implode("\n", $sinMiddleware));
        $this->assertSame([], array_values(array_diff(array_keys($declaradas), $nombres)), 'Hay permisos declarados para rutas que no existen.');
    }

    public function test_los_modulos_declarados_existen(): void
    {
        $existentes = \App\Models\Modulo::pluck('clave')->all();
        foreach (config('permisos_rutas') as $ruta => $modulos) {
            foreach ((array) $modulos as $m) {
                if (in_array($m, ['publica', 'autenticado'], true)) {
                    continue;
                }
                $this->assertContains($m, $existentes, "La ruta {$ruta} usa el módulo «{$m}», que no existe en la tabla modulos.");
            }
        }
    }
}
