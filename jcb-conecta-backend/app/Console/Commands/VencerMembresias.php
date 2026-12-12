<?php

namespace App\Console\Commands;

use App\Services\MembresiaService;
use App\Services\PublicidadService;
use Illuminate\Console\Command;

/** F2-5 (D-7, D-12): vence los planes pagados y la publicidad, y avisa antes del vencimiento. */
class VencerMembresias extends Command
{
    protected $signature = 'membresias:vencer';

    protected $description = 'Devuelve al plan inicial los planes pagados vencidos, avisa los próximos a vencer y actualiza la publicidad';

    public function handle(MembresiaService $membresias, PublicidadService $publicidad): int
    {
        $m = $membresias->vencer();
        $p = $publicidad->vencer();
        $this->info("Planes vencidos: {$m['vencidos']} · avisos de vencimiento: {$m['avisos']} · publicidad activada: {$p['activadas']} · publicidad vencida: {$p['vencidas']}");

        return self::SUCCESS;
    }
}
