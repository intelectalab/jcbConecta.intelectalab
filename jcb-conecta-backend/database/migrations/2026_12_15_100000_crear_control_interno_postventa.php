<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * F2-1 Control interno y postventa (estructura). Repetible.
 *  - P-47: nivel de permiso por rol y módulo (ver / editar / aprobar).
 *  - P-60: feriados para contar días hábiles.
 *  - P-57: casos (reclamos, devoluciones y cancelaciones) con sus mensajes; reemplazan a las incidencias.
 *  - P-58: cancelación de la orden y monto reembolsado del anticipo.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('rol_modulo', function (Blueprint $table) {
            if (! Schema::hasColumn('rol_modulo', 'nivel')) {
                $table->enum('nivel', ['ver', 'editar', 'aprobar'])->default('editar')->after('modulo_id')
                    ->comment('P-47: ver = solo consulta; editar = registra y modifica; aprobar = además autoriza');
            }
        });

        if (! Schema::hasTable('feriados')) {
            Schema::create('feriados', function (Blueprint $table) {
                $table->id();
                $table->date('fecha')->unique();
                $table->string('descripcion', 120);
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('casos')) {
            Schema::create('casos', function (Blueprint $table) {
                $table->id();
                $table->string('codigo', 20)->unique()->comment('RC-0001');
                $table->enum('tipo', ['Reclamo', 'Devolución', 'Cancelación']);
                $table->foreignId('orden_id')->constrained('ordenes')->cascadeOnDelete();
                $table->foreignId('comprador_id')->constrained('compradores');
                $table->foreignId('fabricante_id')->constrained('fabricantes');
                $table->enum('abierto_por', ['comprador', 'fabricante', 'jcb']);
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete()->comment('Quién lo abrió');
                $table->text('motivo');
                $table->foreignId('area_rol_id')->nullable()->constrained('roles')->nullOnDelete()->comment('Área responsable (rol interno)');
                $table->date('plazo_at')->comment('Fecha límite de respuesta (días hábiles, P-60)');
                $table->enum('estado', ['Abierto', 'En análisis', 'Resuelto', 'Rechazado'])->default('Abierto')->index();
                $table->boolean('fabricante_acepta')->nullable()->comment('P-58: cancelación con producción iniciada');
                $table->timestamp('fabricante_respuesta_at')->nullable();
                $table->text('resolucion')->nullable();
                $table->foreignId('resuelto_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('resuelto_at')->nullable();
                $table->decimal('monto_reembolso', 14, 2)->nullable()->comment('P-58: reembolso del anticipo al cancelar');
                $table->unsignedBigInteger('incidencia_id')->nullable()->unique()->comment('Incidencia de Fase 1 de la que proviene');
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('caso_mensajes')) {
            Schema::create('caso_mensajes', function (Blueprint $table) {
                $table->id();
                $table->foreignId('caso_id')->constrained('casos')->cascadeOnDelete();
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->enum('parte', ['comprador', 'fabricante', 'jcb']);
                $table->text('texto');
                $table->string('adjunto_ruta')->nullable()->comment('Archivo privado (evidencia)');
                $table->string('adjunto_mime', 100)->nullable();
                $table->string('adjunto_nombre', 200)->nullable();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        Schema::table('ordenes', function (Blueprint $table) {
            if (! Schema::hasColumn('ordenes', 'cancelada_at')) {
                $table->timestamp('cancelada_at')->nullable()->after('hito_actual')->comment('P-58: orden cancelada (no avanza más)');
            }
        });

        Schema::table('anticipos', function (Blueprint $table) {
            if (! Schema::hasColumn('anticipos', 'monto_reembolsado')) {
                $table->decimal('monto_reembolsado', 14, 2)->nullable()->after('monto')->comment('P-58: puede ser menor al anticipo');
            }
        });
    }

    public function down(): void
    {
        Schema::table('anticipos', function (Blueprint $table) {
            if (Schema::hasColumn('anticipos', 'monto_reembolsado')) {
                $table->dropColumn('monto_reembolsado');
            }
        });
        Schema::table('ordenes', function (Blueprint $table) {
            if (Schema::hasColumn('ordenes', 'cancelada_at')) {
                $table->dropColumn('cancelada_at');
            }
        });
        Schema::dropIfExists('caso_mensajes');
        Schema::dropIfExists('casos');
        Schema::dropIfExists('feriados');
        Schema::table('rol_modulo', function (Blueprint $table) {
            if (Schema::hasColumn('rol_modulo', 'nivel')) {
                $table->dropColumn('nivel');
            }
        });
    }
};
