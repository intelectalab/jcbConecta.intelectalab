<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * E0 - Roles, módulos del menú y permisos por rol (rol_modulo).
 * Repetible: cada tabla se crea solo si no existe.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('roles')) {
            Schema::create('roles', function (Blueprint $table) {
                $table->id();
                $table->string('clave', 40)->unique();
                $table->string('nombre', 80);
                $table->enum('tipo', ['interno', 'comprador', 'fabricante']);
                $table->string('descripcion', 255)->nullable();
                $table->unsignedSmallInteger('orden')->default(0);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('modulos')) {
            Schema::create('modulos', function (Blueprint $table) {
                $table->id();
                $table->string('clave', 60)->unique();
                $table->string('nombre', 120);
                $table->string('ruta', 120)->comment('Ruta del frontend');
                $table->string('icono', 60)->comment('Nombre del icono lucide-react');
                $table->boolean('activo')->default(true);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('rol_modulo')) {
            Schema::create('rol_modulo', function (Blueprint $table) {
                $table->id();
                $table->foreignId('rol_id')->constrained('roles')->cascadeOnDelete();
                $table->foreignId('modulo_id')->constrained('modulos')->cascadeOnDelete();
                $table->string('seccion', 60)->comment('Sección del menú lateral para este rol');
                $table->string('titulo', 120)->nullable()->comment('Título del módulo para este rol, si difiere del nombre');
                $table->unsignedSmallInteger('orden_seccion')->default(0);
                $table->unsignedSmallInteger('orden')->default(0);
                $table->timestamps();
                $table->unique(['rol_id', 'modulo_id']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('rol_modulo');
        Schema::dropIfExists('modulos');
        Schema::dropIfExists('roles');
    }
};
