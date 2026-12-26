<?php

namespace App\Console\Commands;

use App\Services\RegistroService;
use Illuminate\Console\Command;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Route;

/** D-40: exporta rutas, permisos y textos que la API en Node debe respetar mientras se migra módulo por módulo. */
class ExportarContrato extends Command
{
    protected $signature = 'api:exportar-contrato {destino=../jcb-conecta-api/src/contrato.json}';

    protected $description = 'Escribe rutas, permisos, niveles y mensajes para la API en Node';

    public function handle(): int
    {
        $rutas = collect(Route::getRoutes()->getRoutes())->filter(fn ($r) => str_starts_with($r->uri(), 'api/'))
            ->map(fn ($r) => ['nombre' => $r->getName(), 'metodo' => $r->methods()[0], 'ruta' => '/'.$r->uri(),
                'permiso' => config('permisos_rutas')[$r->getName()] ?? null,
                'nivel' => in_array($r->getName(), config('niveles_rutas.aprobar'), true) ? 'aprobar' : ($r->methods()[0] === 'GET' ? 'ver' : 'editar')])
            ->sortBy('nombre')->values();
        $mensajes = Arr::except(require lang_path('es/validation.php'), ['attributes', 'custom']);
        $datos = [
            'rutas' => $rutas,
            'validacion' => ['mensajes' => Arr::dot($mensajes), 'nombres' => __('validation.attributes')],
            'eventos' => config('notificaciones.eventos'),
            'privacidad' => config('jcb.privacidad'),
            'privacidad_publica' => config('privacidad'),
            'terminos_version' => config('jcb.terminos.version'),
            'documentos_empresa' => collect(config('documentos_empresa'))->map(fn ($d) => ['indicaciones' => $d['indicaciones'], 'formato' => $d['formato'] ?? null]),
            'documentos_persona' => ['por_pais' => RegistroService::DOCUMENTOS_POR_PAIS, 'ayuda' => RegistroService::AYUDA_DOCUMENTO,
                'formato' => array_map(fn ($r) => trim($r, '/'), RegistroService::FORMATO_DOCUMENTO)],
        ];
        file_put_contents(base_path($this->argument('destino')), json_encode($datos, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)."\n");
        $this->info("{$rutas->count()} rutas exportadas.");

        return self::SUCCESS;
    }
}
