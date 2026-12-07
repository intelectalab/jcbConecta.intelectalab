<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * E0 - Bitácora de auditoría, configuración, notificaciones, preferencias y consentimientos.
 * Repetible: cada tabla se crea solo si no existe.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('bitacora')) {
            Schema::create('bitacora', function (Blueprint $table) {
                $table->id();
                $table->timestamp('fecha')->useCurrent()->index();
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('usuario', 160)->comment('Nombre del usuario al momento del evento');
                $table->string('accion', 500);
                $table->string('modulo', 60)->index();
                $table->string('entidad_tipo', 60)->nullable();
                $table->unsignedBigInteger('entidad_id')->nullable();
                $table->string('ip', 45)->nullable();
                $table->index(['entidad_tipo', 'entidad_id']);
            });
        }

        if (! Schema::hasTable('configuracion')) {
            Schema::create('configuracion', function (Blueprint $table) {
                $table->id();
                $table->string('clave', 60)->unique();
                $table->string('valor', 255);
                $table->enum('tipo', ['entero', 'decimal', 'booleano', 'texto']);
                $table->string('grupo', 60);
                $table->string('etiqueta', 160);
                $table->string('descripcion', 255)->nullable();
                $table->decimal('minimo', 12, 4)->nullable();
                $table->decimal('maximo', 12, 4)->nullable();
                $table->unsignedSmallInteger('orden')->default(0);
                $table->unsignedBigInteger('updated_by')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('notificaciones')) {
            Schema::create('notificaciones', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->string('evento', 60)->nullable();
                $table->string('texto', 500);
                $table->string('enlace', 255)->nullable();
                $table->timestamp('leida_at')->nullable();
                $table->timestamps();
                $table->index(['user_id', 'leida_at']);
            });
        }

        if (! Schema::hasTable('preferencias_notificacion')) {
            Schema::create('preferencias_notificacion', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->string('evento', 60);
                $table->boolean('app')->default(true);
                $table->boolean('correo')->default(true);
                $table->timestamps();
                $table->unique(['user_id', 'evento']);
            });
        }

        if (! Schema::hasTable('consentimientos')) {
            Schema::create('consentimientos', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->enum('documento', ['terminos', 'privacidad']);
                $table->string('version', 20);
                $table->timestamp('aceptado_at');
                $table->string('ip', 45)->nullable();
                $table->timestamps();
                $table->unique(['user_id', 'documento', 'version']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('consentimientos');
        Schema::dropIfExists('preferencias_notificacion');
        Schema::dropIfExists('notificaciones');
        Schema::dropIfExists('configuracion');
        Schema::dropIfExists('bitacora');
    }
};
