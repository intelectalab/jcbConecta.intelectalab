<?php

namespace App\Console\Commands;

use App\Services\ReferidoService;
use Illuminate\Console\Command;

/** Tarea diaria: devuelve el plan base al vencer un premio de referidos y marca los canjes vencidos. */
class VencerPremios extends Command
{
    protected $signature = 'premios:vencer';

    protected $description = 'Vence los premios de referidos (plan superior temporal y beneficios)';

    public function handle(ReferidoService $referidos): int
    {
        $n = $referidos->vencerPremios();
        $this->info("Premios vencidos: {$n}");

        return self::SUCCESS;
    }
}
