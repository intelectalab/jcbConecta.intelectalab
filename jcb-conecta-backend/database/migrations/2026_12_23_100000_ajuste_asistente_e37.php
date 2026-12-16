<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * E37: «¿cómo pago mi plan?» empataba con el anticipo, que también tiene «pago». Se agrega «pago» a las palabras clave
 * del tema del plan. Solo si JCB no las cambió desde la pantalla Asistente.
 */
return new class extends Migration
{
    private const PREGUNTA = '¿Cómo pago o renuevo mi plan?';

    private const ANTES = 'membresia plan pagar renovar premium business pro vencimiento';

    private const AHORA = 'membresia plan pago pagar renovar premium business pro vencimiento';

    public function up(): void
    {
        DB::table('conocimiento')->where('pregunta', self::PREGUNTA)->where('palabras_clave', self::ANTES)
            ->update(['palabras_clave' => self::AHORA, 'updated_at' => now()]);
    }

    public function down(): void
    {
        DB::table('conocimiento')->where('pregunta', self::PREGUNTA)->where('palabras_clave', self::AHORA)
            ->update(['palabras_clave' => self::ANTES, 'updated_at' => now()]);
    }
};
