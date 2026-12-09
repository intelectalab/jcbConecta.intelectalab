<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * F2-2 Pagos al fabricante y trading (estructura). Repetible.
 *  - P-51: el saldo del fabricante es el valor de la mercadería ± ajustes aprobados − pagos, con pagos parciales.
 *  - P-47: cada pago nace como una solicitud que aprueba otra persona con nivel «Aprobar»; los ajustes también se aprueban.
 *  - 3.3 y P-52: cadena de compras y trading (modalidad B) con la factura de exportación (número y PDF, sin SUNAT).
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('solicitudes_pago_fabricante')) {
            Schema::create('solicitudes_pago_fabricante', function (Blueprint $table) {
                $table->id();
                $table->string('codigo', 20)->unique()->comment('SP-0001');
                $table->foreignId('orden_id')->constrained('ordenes')->cascadeOnDelete();
                $table->enum('concepto', ['Adelanto al taller', 'Saldo']);
                $table->decimal('monto', 14, 2);
                $table->string('nota', 300)->nullable();
                $table->enum('estado', ['Solicitado', 'Aprobado', 'Rechazado', 'Pagado'])->default('Solicitado')->index();
                $table->foreignId('solicitado_por')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('decidido_por')->nullable()->constrained('users')->nullOnDelete()->comment('Quién aprobó o rechazó');
                $table->timestamp('decidido_at')->nullable();
                $table->string('motivo_rechazo', 300)->nullable();
                $table->foreignId('pago_fabricante_id')->nullable()->unique()->constrained('pagos_fabricante')->nullOnDelete();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('ajustes_fabricante')) {
            Schema::create('ajustes_fabricante', function (Blueprint $table) {
                $table->id();
                $table->string('codigo', 20)->unique()->comment('AJ-0001');
                $table->foreignId('orden_id')->constrained('ordenes')->cascadeOnDelete();
                $table->decimal('monto', 14, 2)->comment('Positivo suma al saldo del fabricante; negativo lo descuenta');
                $table->enum('motivo', ['Diferencia de cantidad', 'Calidad', 'Devolución', 'Penalidad', 'Otro']);
                $table->string('detalle', 500);
                $table->enum('origen', ['Manual', 'Reclamo', 'Inspección'])->default('Manual');
                $table->foreignId('caso_id')->nullable()->constrained('casos')->nullOnDelete();
                $table->enum('estado', ['Solicitado', 'Aprobado', 'Rechazado'])->default('Solicitado')->index();
                $table->foreignId('solicitado_por')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('decidido_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('decidido_at')->nullable();
                $table->string('motivo_rechazo', 300)->nullable();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('ordenes_compra_nacionales')) {
            Schema::create('ordenes_compra_nacionales', function (Blueprint $table) {
                $table->id();
                $table->string('codigo', 20)->unique()->comment('ON-0001: orden de compra de JCB al fabricante (modalidad B)');
                $table->foreignId('orden_id')->unique()->constrained('ordenes')->cascadeOnDelete();
                $table->decimal('monto', 14, 2)->comment('Costo: valor de la mercadería al emitirla');
                $table->foreignId('emitida_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('emitida_at');
                $table->string('factura_fabricante_numero', 40)->nullable()->comment('Factura del fabricante a JCB');
                $table->string('factura_fabricante_ruta')->nullable();
                $table->string('factura_fabricante_mime', 100)->nullable();
                $table->string('factura_fabricante_nombre', 200)->nullable();
                $table->foreignId('propiedad_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('propiedad_at')->nullable()->comment('La mercadería pasa a ser de JCB');
                $table->foreignId('inventario_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('inventario_at')->nullable();
                $table->string('factura_exportacion_numero', 40)->nullable()->comment('P-52: emitida en el facturador de JCB');
                $table->string('factura_exportacion_ruta')->nullable();
                $table->string('factura_exportacion_mime', 100)->nullable();
                $table->string('factura_exportacion_nombre', 200)->nullable();
                $table->foreignId('factura_exportacion_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('factura_exportacion_at')->nullable();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->softDeletes();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('ordenes_compra_nacionales');
        Schema::dropIfExists('ajustes_fabricante');
        Schema::dropIfExists('solicitudes_pago_fabricante');
    }
};
