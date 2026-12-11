<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * F2-3 Almacén (P-53, P-54; flujo 3.4).
 *  - puntos_control: lista configurable de la inspección (costuras, tallas, etiquetas, empaque…).
 *  - inspecciones e inspeccion_puntos: inspección de cada recepción (unidades recibidas, diferencia y resultado por punto).
 *  - recepciones.lote: cada recepción es un lote del Kardex (LT-0001).
 *  - almacen_movimientos se amplía para el Kardex: variante (color y talla), lote, signo, ajustes y reversos con aprobación.
 * Repetible: cada cambio se aplica solo si falta.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('puntos_control')) {
            Schema::create('puntos_control', function (Blueprint $table) {
                $table->id();
                $table->string('nombre', 80)->unique();
                $table->string('descripcion', 200)->nullable()->comment('Qué se revisa');
                $table->boolean('activo')->default(true);
                $table->unsignedSmallInteger('orden')->default(0);
                $table->timestamps();
            });
        }

        if (! Schema::hasColumn('recepciones', 'lote')) {
            Schema::table('recepciones', function (Blueprint $table) {
                $table->string('lote', 20)->nullable()->unique()->after('orden_id')->comment('P-54: lote del Kardex (LT-0001)');
            });
        }

        if (! Schema::hasTable('inspecciones')) {
            Schema::create('inspecciones', function (Blueprint $table) {
                $table->id();
                $table->foreignId('recepcion_id')->unique()->constrained('recepciones')->cascadeOnDelete();
                $table->foreignId('orden_id')->constrained('ordenes');
                $table->unsignedInteger('unidades_esperadas')->comment('Cantidad de la orden');
                $table->unsignedInteger('unidades_recibidas');
                $table->integer('diferencia')->comment('Recibidas − esperadas (negativo = faltan)');
                $table->enum('estado', ['Conforme', 'Con observaciones']);
                $table->foreignId('responsable_id')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('ajuste_fabricante_id')->nullable()->comment('P-53: ajuste sugerido al saldo del fabricante')
                    ->constrained('ajustes_fabricante')->nullOnDelete();
                $table->foreignId('caso_id')->nullable()->comment('P-53: caso abierto por la inspección')->constrained('casos')->nullOnDelete();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('inspeccion_puntos')) {
            Schema::create('inspeccion_puntos', function (Blueprint $table) {
                $table->id();
                $table->foreignId('inspeccion_id')->constrained('inspecciones')->cascadeOnDelete();
                $table->foreignId('punto_control_id')->nullable()->constrained('puntos_control')->nullOnDelete();
                $table->string('nombre', 80)->comment('Nombre del punto al momento de inspeccionar');
                $table->boolean('conforme');
                $table->string('nota', 300)->nullable();
                $table->timestamps();
            });
        }

        Schema::table('almacen_movimientos', function (Blueprint $table) {
            if (! Schema::hasColumn('almacen_movimientos', 'color')) {
                $table->string('color', 40)->nullable()->after('tipo')->comment('P-54: variante');
                $table->string('talla', 20)->nullable()->after('color');
            }
            if (! Schema::hasColumn('almacen_movimientos', 'recepcion_id')) {
                $table->foreignId('recepcion_id')->nullable()->after('talla')->comment('P-54: lote')->constrained('recepciones')->nullOnDelete();
            }
            if (! Schema::hasColumn('almacen_movimientos', 'signo')) {
                $table->tinyInteger('signo')->default(1)->after('cantidad')->comment('+1 entra, −1 sale');
            }
            if (! Schema::hasColumn('almacen_movimientos', 'estado')) {
                $table->enum('estado', ['Aplicado', 'Por aprobar', 'Rechazado'])->default('Aplicado')->after('signo')
                    ->comment('Ajustes y reversos esperan la aprobación; solo los aplicados cuentan en el saldo');
                $table->string('motivo', 255)->nullable()->after('detalle')->comment('Ajustes y reversos');
                $table->foreignId('revierte_id')->nullable()->after('motivo')->comment('Movimiento que este reverso anula')
                    ->constrained('almacen_movimientos')->nullOnDelete();
                $table->foreignId('decidido_por')->nullable()->after('registrado_por')->constrained('users')->nullOnDelete();
                $table->timestamp('decidido_at')->nullable()->after('decidido_por');
                $table->string('motivo_rechazo', 300)->nullable()->after('decidido_at');
                $table->index(['orden_id', 'color', 'talla']);
            }
        });
        DB::statement("ALTER TABLE almacen_movimientos MODIFY tipo ENUM('Ingreso','Salida a despacho','Ajuste','Reverso') NOT NULL");

        // Datos anteriores: las salidas restan y cada movimiento va al lote de la recepción de su orden.
        DB::table('almacen_movimientos')->where('tipo', 'Salida a despacho')->where('signo', 1)->update(['signo' => -1]);
        DB::table('almacen_movimientos')->whereNull('recepcion_id')
            ->update(['recepcion_id' => DB::raw('(SELECT r.id FROM recepciones r WHERE r.orden_id = almacen_movimientos.orden_id LIMIT 1)')]);
    }

    public function down(): void
    {
        DB::table('almacen_movimientos')->whereIn('tipo', ['Ajuste', 'Reverso'])->delete();
        DB::statement("ALTER TABLE almacen_movimientos MODIFY tipo ENUM('Ingreso','Salida a despacho') NOT NULL");
        Schema::table('almacen_movimientos', function (Blueprint $table) {
            $table->dropIndex(['orden_id', 'color', 'talla']);
            $table->dropConstrainedForeignId('revierte_id');
            $table->dropConstrainedForeignId('decidido_por');
            $table->dropConstrainedForeignId('recepcion_id');
            $table->dropColumn(['color', 'talla', 'signo', 'estado', 'motivo', 'decidido_at', 'motivo_rechazo']);
        });
        Schema::dropIfExists('inspeccion_puntos');
        Schema::dropIfExists('inspecciones');
        Schema::table('recepciones', fn (Blueprint $table) => $table->dropColumn('lote'));
        Schema::dropIfExists('puntos_control');
    }
};
