<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * E6 - Red y soporte: programa de referidos (código de la empresa, referidos, premios y canjes),
 * tickets de soporte, comunicados y primeros pasos. Repetible.
 */
return new class extends Migration
{
    public function up(): void
    {
        foreach (['compradores', 'fabricantes'] as $t) {
            Schema::table($t, function (Blueprint $table) use ($t) {
                if (! Schema::hasColumn($t, 'codigo_referido')) {
                    // plan_base_id y premio_hasta existen desde E1 (crear_planes_y_empresas).
                    $table->string('codigo_referido', 12)->nullable()->after('plan_id')->comment('Código propio para recomendar');
                }
            });
            // Código para las empresas existentes.
            foreach (DB::table($t)->whereNull('codigo_referido')->pluck('id') as $id) {
                DB::table($t)->where('id', $id)->update(['codigo_referido' => ($t === 'compradores' ? 'C' : 'F').strtoupper(Str::random(7))]);
            }
            if (! Schema::hasIndex($t, "{$t}_codigo_referido_unique")) {
                Schema::table($t, fn (Blueprint $table) => $table->unique('codigo_referido'));
            }
        }

        if (! Schema::hasTable('premios')) {
            Schema::create('premios', function (Blueprint $table) {
                $table->id();
                $table->string('nombre', 120);
                $table->unsignedInteger('puntos');
                $table->enum('tipo', ['upgrade', 'beneficio'])->comment('upgrade: plan superior temporal');
                $table->unsignedSmallInteger('meses')->nullable()->comment('Duración del plan superior');
                $table->unsignedSmallInteger('dias')->nullable()->comment('Duración del beneficio');
                $table->enum('para', ['C', 'F', 'CF']);
                $table->boolean('activo')->default(true);
                $table->unsignedSmallInteger('orden')->default(0);
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('referidos')) {
            Schema::create('referidos', function (Blueprint $table) {
                $table->id();
                $table->morphs('referente');
                $table->string('nombre', 160)->comment('Empresa recomendada');
                $table->enum('tipo', ['Comprador', 'Fabricante']);
                $table->string('contacto', 160)->nullable();
                $table->nullableMorphs('empresa');
                $table->enum('estado', ['Invitado', 'Registrado', 'En evaluación', 'Calificado', 'Rechazado'])->default('Invitado');
                $table->unsignedInteger('puntos')->default(0);
                $table->timestamp('calificado_at')->nullable();
                $table->timestamps();
                $table->softDeletes();
                $table->index('estado');
            });
        }

        if (! Schema::hasTable('canjes')) {
            Schema::create('canjes', function (Blueprint $table) {
                $table->id();
                $table->morphs('empresa');
                $table->foreignId('premio_id')->constrained('premios');
                $table->string('premio_nombre', 120)->comment('Nombre al momento del canje');
                $table->unsignedInteger('puntos');
                $table->enum('estado', ['Aplicado', 'Vencido'])->default('Aplicado');
                $table->date('vigente_hasta')->nullable();
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('tickets')) {
            Schema::create('tickets', function (Blueprint $table) {
                $table->id();
                $table->string('codigo', 20)->unique();
                $table->foreignId('user_id')->constrained('users');
                $table->nullableMorphs('empresa');
                $table->string('asunto', 160);
                $table->enum('estado', ['Abierto', 'Respondido', 'Cerrado'])->default('Abierto');
                $table->timestamps();
                $table->softDeletes();
                $table->index('estado');
            });
        }

        if (! Schema::hasTable('ticket_mensajes')) {
            Schema::create('ticket_mensajes', function (Blueprint $table) {
                $table->id();
                $table->foreignId('ticket_id')->constrained('tickets')->cascadeOnDelete();
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->boolean('de_jcb')->default(false);
                $table->text('mensaje');
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('comunicados')) {
            Schema::create('comunicados', function (Blueprint $table) {
                $table->id();
                $table->enum('audiencia', ['Todos', 'Compradores', 'Fabricantes']);
                $table->string('titulo', 160);
                $table->text('mensaje');
                $table->unsignedInteger('cuentas')->default(0)->comment('Empresas activas que lo recibieron');
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('primeros_pasos')) {
            Schema::create('primeros_pasos', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->unsignedTinyInteger('paso')->comment('1 a 5');
                $table->timestamp('completado_at');
                $table->unique(['user_id', 'paso']);
            });
        }
    }

    public function down(): void
    {
        foreach (['primeros_pasos', 'comunicados', 'ticket_mensajes', 'tickets', 'canjes', 'referidos', 'premios'] as $t) {
            Schema::dropIfExists($t);
        }
        foreach (['compradores', 'fabricantes'] as $t) {
            if (Schema::hasIndex($t, "{$t}_codigo_referido_unique")) {
                Schema::table($t, fn (Blueprint $table) => $table->dropUnique("{$t}_codigo_referido_unique"));
            }
            if (Schema::hasColumn($t, 'codigo_referido')) {
                Schema::table($t, fn (Blueprint $table) => $table->dropColumn('codigo_referido'));
            }
        }
    }
};
