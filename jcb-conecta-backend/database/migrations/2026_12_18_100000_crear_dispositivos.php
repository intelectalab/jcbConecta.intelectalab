<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** APP-7: teléfonos que reciben notificaciones push (Firebase Cloud Messaging). */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('dispositivos')) {
            Schema::create('dispositivos', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->foreignId('token_acceso_id')->comment('Sesión de la app: al cerrarla deja de recibir avisos')
                    ->constrained('personal_access_tokens')->cascadeOnDelete();
                $table->string('token_push', 255)->unique()->comment('Token de Firebase del teléfono');
                $table->enum('plataforma', ['android', 'ios']);
                $table->timestamps();
                $table->index('user_id');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('dispositivos');
    }
};
