<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * E0 - Usuarios: rol, empresa, estado, verificación en dos pasos y borrado lógico.
 * Tokens: última actividad, IP y dispositivo para "Sesiones activas" y cierre por inactividad.
 * Repetible: cada columna se agrega solo si no existe.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'rol_id')) {
                $table->foreignId('rol_id')->nullable()->after('id')->constrained('roles');
            }
            if (! Schema::hasColumn('users', 'comprador_id')) {
                // La llave foránea se agrega en la entrega E1, cuando exista la tabla compradores.
                $table->unsignedBigInteger('comprador_id')->nullable()->after('rol_id')->index();
            }
            if (! Schema::hasColumn('users', 'fabricante_id')) {
                $table->unsignedBigInteger('fabricante_id')->nullable()->after('comprador_id')->index();
            }
            if (! Schema::hasColumn('users', 'activo')) {
                $table->boolean('activo')->default(true)->after('password');
            }
            if (! Schema::hasColumn('users', 'two_factor_secret')) {
                $table->text('two_factor_secret')->nullable()->after('activo');
            }
            if (! Schema::hasColumn('users', 'two_factor_confirmado_at')) {
                $table->timestamp('two_factor_confirmado_at')->nullable()->after('two_factor_secret');
            }
            if (! Schema::hasColumn('users', 'ultimo_acceso_at')) {
                $table->timestamp('ultimo_acceso_at')->nullable()->after('two_factor_confirmado_at');
            }
            if (! Schema::hasColumn('users', 'created_by')) {
                $table->unsignedBigInteger('created_by')->nullable();
                $table->unsignedBigInteger('updated_by')->nullable();
            }
            if (! Schema::hasColumn('users', 'deleted_at')) {
                $table->softDeletes();
            }
        });

        Schema::table('personal_access_tokens', function (Blueprint $table) {
            if (! Schema::hasColumn('personal_access_tokens', 'actividad_at')) {
                $table->timestamp('actividad_at')->nullable()->after('last_used_at');
            }
            if (! Schema::hasColumn('personal_access_tokens', 'ip')) {
                $table->string('ip', 45)->nullable()->after('actividad_at');
            }
            if (! Schema::hasColumn('personal_access_tokens', 'dispositivo')) {
                $table->string('dispositivo', 160)->nullable()->after('ip');
            }
        });
    }

    public function down(): void
    {
        Schema::table('personal_access_tokens', function (Blueprint $table) {
            $table->dropColumn(['actividad_at', 'ip', 'dispositivo']);
        });
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('rol_id');
            $table->dropColumn(['comprador_id', 'fabricante_id', 'activo', 'two_factor_secret',
                'two_factor_confirmado_at', 'ultimo_acceso_at', 'created_by', 'updated_by', 'deleted_at']);
        });
    }
};
