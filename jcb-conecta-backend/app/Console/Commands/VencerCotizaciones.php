<?php

namespace App\Console\Commands;

use App\Services\CotizacionService;
use Illuminate\Console\Command;

/** Pasa a "Vencida" las cotizaciones respondidas cuya validez ya pasó (P-27). Se programa cada hora. */
class VencerCotizaciones extends Command
{
    protected $signature = 'cotizaciones:vencer';

    protected $description = 'Marca como vencidas las cotizaciones respondidas fuera de su validez';

    public function handle(CotizacionService $cotizaciones): int
    {
        $this->info('Cotizaciones vencidas: '.$cotizaciones->vencer());

        return self::SUCCESS;
    }
}
