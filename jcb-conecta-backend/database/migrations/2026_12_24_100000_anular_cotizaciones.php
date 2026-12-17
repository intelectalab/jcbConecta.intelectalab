<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * E44 (D-25): JCB puede anular una cotización sin orden (Solicitada o Respondida) con un motivo. No se borra ni se
 * edita: queda en el historial con el estado «Anulada», quién la anuló y por qué.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement("ALTER TABLE cotizaciones MODIFY estado ENUM('Solicitada','Respondida','Aceptada','Rechazada','Vencida','Anulada') NOT NULL DEFAULT 'Solicitada'");
        Schema::table('cotizaciones', function (Blueprint $t) {
            $t->string('motivo_anulacion', 500)->nullable()->after('resuelta_at');
            $t->foreignId('anulada_por')->nullable()->after('motivo_anulacion')->constrained('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        DB::table('cotizaciones')->where('estado', 'Anulada')->update(['estado' => 'Rechazada']);
        Schema::table('cotizaciones', function (Blueprint $t) {
            $t->dropConstrainedForeignId('anulada_por');
            $t->dropColumn('motivo_anulacion');
        });
        DB::statement("ALTER TABLE cotizaciones MODIFY estado ENUM('Solicitada','Respondida','Aceptada','Rechazada','Vencida') NOT NULL DEFAULT 'Solicitada'");
    }
};
