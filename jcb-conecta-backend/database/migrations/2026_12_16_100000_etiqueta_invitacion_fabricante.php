<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** La vigencia de invitacion_dias es la del enlace que se envía a un fabricante invitado, no a un usuario del equipo. */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('configuracion')->where('clave', 'invitacion_dias')->update(['etiqueta' => 'Vigencia de la invitación a un fabricante (días)']);
    }

    public function down(): void
    {
        DB::table('configuracion')->where('clave', 'invitacion_dias')->update(['etiqueta' => 'Vigencia de una invitación al equipo (días)']);
    }
};
