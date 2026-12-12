<?php

use Illuminate\Support\Facades\Schedule;

// Tareas programadas. En el servidor requieren el cron: * * * * * php artisan schedule:run
Schedule::command('cotizaciones:vencer')->hourly()->withoutOverlapping();
Schedule::command('premios:vencer')->dailyAt('00:10')->withoutOverlapping();
// F2-5: después de los premios, para que un premio vencido no se cruce con el plan pagado.
Schedule::command('membresias:vencer')->dailyAt('00:20')->withoutOverlapping();
