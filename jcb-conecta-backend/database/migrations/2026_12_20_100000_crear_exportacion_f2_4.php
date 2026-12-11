<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * F2-4 Exportación (P-55, P-56; flujo 3.5).
 *  - tramos_exportacion: tramos de cada vía, configurables (el último, «Entregado al comprador», es fijo y no se guarda aquí).
 *  - consolidados y consolidado_orden: expediciones que agrupan órdenes recibidas en JCB con el mismo destino y vía.
 *  - consolidado_tramos: historial del tracking.
 *  - documentos_exportacion: archivos privados del consolidado (el packing list consolidado se genera en PDF).
 * Repetible: cada tabla se crea solo si falta.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('tramos_exportacion')) {
            Schema::create('tramos_exportacion', function (Blueprint $table) {
                $table->id();
                $table->enum('via', ['Aérea', 'Marítima', 'Terrestre']);
                $table->string('nombre', 120);
                $table->boolean('activo')->default(true);
                $table->unsignedSmallInteger('orden')->default(0);
                $table->timestamps();
                $table->unique(['via', 'nombre']);
            });
        }

        if (! Schema::hasTable('consolidados')) {
            Schema::create('consolidados', function (Blueprint $table) {
                $table->id();
                $table->string('codigo', 20)->unique()->comment('C-0001');
                $table->enum('via', ['Aérea', 'Marítima', 'Terrestre']);
                $table->string('destino', 160)->comment('Ciudad de los compradores (P-55)');
                $table->unsignedInteger('bultos')->nullable();
                $table->decimal('peso_kg', 10, 2)->nullable();
                $table->decimal('volumen_m3', 8, 2)->nullable();
                $table->string('transportista', 160)->nullable();
                $table->string('guia', 80)->nullable()->comment('Guía aérea, conocimiento de embarque o guía terrestre');
                $table->enum('estado', ['En preparación', 'En tránsito', 'Entregado'])->default('En preparación')->index();
                $table->json('tramos')->comment('Tramos de la vía al crearlo; el último es «Entregado al comprador»');
                $table->unsignedSmallInteger('tramo_actual')->default(0)->comment('Índice en tramos');
                $table->string('observaciones', 1000)->nullable();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('consolidado_orden')) {
            Schema::create('consolidado_orden', function (Blueprint $table) {
                $table->id();
                $table->foreignId('consolidado_id')->constrained('consolidados')->cascadeOnDelete();
                $table->foreignId('orden_id')->unique()->comment('Una orden viaja en un solo consolidado')->constrained('ordenes');
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('consolidado_tramos')) {
            Schema::create('consolidado_tramos', function (Blueprint $table) {
                $table->id();
                $table->foreignId('consolidado_id')->constrained('consolidados')->cascadeOnDelete();
                $table->unsignedSmallInteger('indice');
                $table->string('nombre', 120);
                $table->date('fecha');
                $table->string('nota', 300)->nullable();
                $table->foreignId('registrado_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('documentos_exportacion')) {
            Schema::create('documentos_exportacion', function (Blueprint $table) {
                $table->id();
                $table->foreignId('consolidado_id')->constrained('consolidados')->cascadeOnDelete();
                $table->enum('tipo', ['factura_exportacion', 'guia_nacional', 'guia_internacional', 'certificado_origen']);
                $table->string('numero', 80)->nullable();
                $table->date('fecha')->nullable();
                $table->string('ruta', 255)->comment('Disco privado');
                $table->string('mime', 100);
                $table->string('nombre', 200);
                $table->foreignId('subido_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->unique(['consolidado_id', 'tipo']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('documentos_exportacion');
        Schema::dropIfExists('consolidado_tramos');
        Schema::dropIfExists('consolidado_orden');
        Schema::dropIfExists('consolidados');
        Schema::dropIfExists('tramos_exportacion');
    }
};
