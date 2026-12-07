<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * E5 - Logística y finanzas: ubicaciones y movimientos de almacén (ingreso y salida a despacho),
 * embalaje y ficha de envío, pagos al fabricante y origen de la recompra en la cotización. Repetible.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('ubicaciones')) {
            Schema::create('ubicaciones', function (Blueprint $table) {
                $table->id();
                $table->string('codigo', 40)->unique();
                $table->boolean('es_despacho')->default(false)->comment('Zona de despacho: destino de las salidas');
                $table->boolean('activa')->default(true);
                $table->unsignedSmallInteger('orden')->default(0);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('almacen_movimientos')) {
            Schema::create('almacen_movimientos', function (Blueprint $table) {
                $table->id();
                $table->string('codigo', 20)->unique();
                $table->foreignId('orden_id')->constrained('ordenes');
                $table->enum('tipo', ['Ingreso', 'Salida a despacho']);
                $table->unsignedInteger('cantidad');
                $table->foreignId('ubicacion_id')->constrained('ubicaciones');
                $table->string('detalle', 255)->nullable();
                $table->date('fecha');
                $table->foreignId('registrado_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->softDeletes();
                $table->index(['orden_id', 'tipo']);
            });
        }

        if (! Schema::hasTable('envios')) {
            Schema::create('envios', function (Blueprint $table) {
                $table->id();
                $table->foreignId('orden_id')->unique()->constrained('ordenes');
                $table->unsignedInteger('bultos')->nullable();
                $table->decimal('peso_kg', 10, 2)->nullable();
                $table->string('dimensiones', 60)->nullable();
                $table->string('observaciones', 1000)->nullable();
                $table->string('foto_ruta', 255)->nullable()->comment('Disco privado');
                $table->string('foto_mime', 100)->nullable();
                $table->string('consignatario', 160)->nullable();
                $table->string('destino', 160)->nullable();
                $table->string('ruta', 200)->nullable();
                $table->enum('via', ['Aérea', 'Marítima', 'Terrestre'])->nullable();
                $table->string('transportista', 160)->nullable();
                $table->string('guia', 80)->nullable();
                $table->date('fecha_salida')->nullable();
                $table->date('fecha_entrega')->nullable()->comment('Marca el hito 6 (P-20)');
                $table->unsignedBigInteger('created_by')->nullable();
                $table->unsignedBigInteger('updated_by')->nullable();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('pagos_fabricante')) {
            Schema::create('pagos_fabricante', function (Blueprint $table) {
                $table->id();
                $table->foreignId('orden_id')->constrained('ordenes');
                $table->date('fecha');
                $table->decimal('monto', 12, 2);
                $table->string('referencia', 120)->comment('Operación o comprobante');
                $table->string('concepto', 160);
                $table->string('comprobante_ruta', 255)->nullable()->comment('Disco privado');
                $table->string('comprobante_mime', 100)->nullable();
                $table->string('comprobante_nombre', 200)->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->unsignedBigInteger('updated_by')->nullable();
                $table->timestamps();
                $table->softDeletes();
                $table->index('orden_id');
            });
        }

        Schema::table('cotizaciones', function (Blueprint $table) {
            if (! Schema::hasColumn('cotizaciones', 'orden_origen_id')) {
                $table->foreignId('orden_origen_id')->nullable()->after('especificaciones')->constrained('ordenes')->nullOnDelete()->comment('Recompra');
            }
        });
    }

    public function down(): void
    {
        Schema::table('cotizaciones', function (Blueprint $table) {
            if (Schema::hasColumn('cotizaciones', 'orden_origen_id')) {
                $table->dropConstrainedForeignId('orden_origen_id');
            }
        });
        foreach (['pagos_fabricante', 'envios', 'almacen_movimientos', 'ubicaciones'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
