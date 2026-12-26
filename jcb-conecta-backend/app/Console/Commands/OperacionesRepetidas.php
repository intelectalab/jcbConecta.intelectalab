<?php

namespace App\Console\Commands;

use App\Models\Anticipo;
use App\Models\Orden;
use Illuminate\Console\Command;

/** E56: lista los números de operación usados más de una vez en pagos anteriores al control. Solo lee: JCB decide qué hacer. */
class OperacionesRepetidas extends Command
{
    protected $signature = 'pagos:repetidos';

    protected $description = 'Lista los números de operación bancaria registrados más de una vez';

    public function handle(): int
    {
        $pagos = Anticipo::where('estado', '!=', Anticipo::OBSERVADO)->whereNotNull('referencia_clave')->with('comprador:id,razon_social')->get()
            ->map(fn ($a) => [$a->referencia_clave, $a->codigo, $a->comprador->razon_social, (string) $a->monto, $a->estado])
            ->concat(Orden::whereNotNull('saldo_referencia_clave')->with('comprador:id,razon_social')->get()
                ->map(fn ($o) => [$o->saldo_referencia_clave, "Saldo {$o->codigo}", $o->comprador->razon_social, (string) $o->saldo_monto, 'Pagado']));
        $repetidos = $pagos->groupBy(0)->filter(fn ($g, $clave) => $clave !== '' && $g->count() > 1)->flatten(1);
        if ($repetidos->isEmpty()) {
            $this->info('No hay números de operación repetidos.');
        } else {
            $this->table(['Operación', 'Pago', 'Comprador', 'Monto', 'Estado'], $repetidos->all());
        }

        return self::SUCCESS;
    }
}
