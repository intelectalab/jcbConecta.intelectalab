<?php

use Illuminate\Support\Facades\Schedule;

// Tareas programadas. En el servidor requieren el cron: * * * * * php artisan schedule:run
Schedule::command('cotizaciones:vencer')->hourly()->withoutOverlapping();
Schedule::command('premios:vencer')->dailyAt('00:10')->withoutOverlapping();
