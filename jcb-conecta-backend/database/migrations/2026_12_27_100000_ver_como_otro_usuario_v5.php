<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** V5 (D-29): el administrador ve la plataforma como otro usuario, solo de consulta. El token guarda quién mira. Repetible. */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('personal_access_tokens', 'visto_por')) {
            Schema::table('personal_access_tokens', function (Blueprint $t) {
                $t->foreignId('visto_por')->nullable()->after('dispositivo')->constrained('users')->cascadeOnDelete();
            });
        }
    }

    public function down(): void
    {
        // Sin la columna, un token de «ver como» sería un acceso completo: se borran antes.
        DB::table('personal_access_tokens')->whereNotNull('visto_por')->delete();
        Schema::table('personal_access_tokens', fn (Blueprint $t) => $t->dropConstrainedForeignId('visto_por'));
    }
};
