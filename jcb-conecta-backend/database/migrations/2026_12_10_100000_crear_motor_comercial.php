<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * E3 - Motor comercial: secuencias de códigos, cotizaciones (variantes, escalas, contraoferta),
 * muestras, órdenes (creación al aceptar; sus pantallas llegan en E4) y chat protegido
 * (hilos, mensajes con retención y apelaciones). Repetible.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('secuencias')) {
            Schema::create('secuencias', function (Blueprint $table) {
                $table->string('clave', 40)->primary()->comment('Prefijo del código, p. ej. CT, MU, OC-2612');
                $table->unsignedInteger('ultimo')->default(0);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('cotizaciones')) {
            Schema::create('cotizaciones', function (Blueprint $table) {
                $table->id();
                $table->string('codigo', 20)->unique();
                $table->foreignId('comprador_id')->constrained('compradores');
                $table->foreignId('fabricante_id')->constrained('fabricantes');
                $table->foreignId('producto_id')->constrained('productos');
                $table->unsignedInteger('cantidad');
                $table->text('indicaciones')->nullable();
                $table->boolean('solicita_muestra')->default(false);
                $table->enum('incoterm', ['Puesto en almacén JCB Lima', 'FOB Callao', 'CIF La Guaira'])->nullable();
                $table->date('fecha_requerida')->nullable();
                $table->text('especificaciones')->nullable();
                $table->enum('estado', ['Solicitada', 'Respondida', 'Aceptada', 'Rechazada', 'Vencida'])->default('Solicitada');
                $table->decimal('precio_unitario', 10, 2)->nullable();
                $table->boolean('precio_incluye_impuesto')->default(false);
                $table->unsignedSmallInteger('plazo_dias')->nullable();
                $table->unsignedSmallInteger('validez_dias')->nullable();
                $table->date('vence_el')->nullable();
                $table->string('condicion_pago', 60)->nullable();
                $table->timestamp('respondida_at')->nullable();
                $table->timestamp('resuelta_at')->nullable()->comment('Aceptada, rechazada o vencida');
                $table->foreignId('solicitada_por')->nullable()->constrained('users')->nullOnDelete();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->unsignedBigInteger('updated_by')->nullable();
                $table->timestamps();
                $table->softDeletes();
                $table->index(['comprador_id', 'created_at']);
                $table->index(['fabricante_id', 'estado']);
            });
        }

        if (! Schema::hasTable('cotizacion_variantes')) {
            Schema::create('cotizacion_variantes', function (Blueprint $table) {
                $table->id();
                $table->foreignId('cotizacion_id')->constrained('cotizaciones')->cascadeOnDelete();
                $table->string('color', 40);
                $table->string('talla', 20);
                $table->unsignedInteger('cantidad');
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('cotizacion_escalas')) {
            Schema::create('cotizacion_escalas', function (Blueprint $table) {
                $table->id();
                $table->foreignId('cotizacion_id')->constrained('cotizaciones')->cascadeOnDelete();
                $table->unsignedInteger('desde_cantidad');
                $table->decimal('precio', 10, 2);
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('contraofertas')) {
            Schema::create('contraofertas', function (Blueprint $table) {
                $table->id();
                $table->foreignId('cotizacion_id')->unique()->constrained('cotizaciones')->cascadeOnDelete();
                $table->decimal('precio', 10, 2);
                $table->string('comentario', 255)->nullable();
                $table->enum('estado', ['Pendiente', 'Aceptada', 'Rechazada'])->default('Pendiente');
                $table->timestamp('resuelta_at')->nullable();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('muestras')) {
            Schema::create('muestras', function (Blueprint $table) {
                $table->id();
                $table->string('codigo', 20)->unique();
                $table->foreignId('cotizacion_id')->unique()->constrained('cotizaciones')->cascadeOnDelete();
                $table->enum('estado', ['Solicitada', 'Enviada', 'Recibida', 'Aprobada', 'Rechazada'])->default('Solicitada');
                $table->string('guia', 120)->nullable()->comment('Courier y guía de seguimiento');
                $table->timestamp('enviada_at')->nullable();
                $table->timestamp('recibida_at')->nullable();
                $table->timestamp('resuelta_at')->nullable();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('ordenes')) {
            Schema::create('ordenes', function (Blueprint $table) {
                $table->id();
                $table->string('codigo', 20)->unique();
                $table->foreignId('cotizacion_id')->unique()->constrained('cotizaciones');
                $table->foreignId('comprador_id')->constrained('compradores');
                $table->foreignId('fabricante_id')->constrained('fabricantes');
                $table->foreignId('producto_id')->constrained('productos');
                $table->unsignedInteger('cantidad');
                $table->decimal('precio_unitario', 10, 2)->comment('Precio del fabricante, sin impuesto');
                $table->boolean('precio_incluye_impuesto')->default(false);
                $table->enum('modalidad', ['A', 'B'])->comment('A = Intermediación, B = Trading. Bloqueada.');
                $table->decimal('porcentaje_jcb', 5, 2)->comment('Comisión (A) o margen (B) congelado al aceptar');
                $table->decimal('valor_mercaderia', 12, 2)->comment('Cantidad x precio del fabricante');
                $table->decimal('monto_jcb', 12, 2)->comment('Comisión o margen de JCB');
                $table->decimal('total_comprador', 12, 2)->comment('Lo que paga el comprador, sin impuesto (P-02)');
                $table->string('condicion_pago', 60)->nullable();
                $table->string('incoterm', 40)->nullable();
                $table->unsignedSmallInteger('plazo_dias')->nullable();
                $table->unsignedTinyInteger('hito_actual')->default(0)->comment('0 = Pendiente de anticipo; 1 a 6 = hitos TRADE PROTECT');
                $table->unsignedBigInteger('created_by')->nullable();
                $table->unsignedBigInteger('updated_by')->nullable();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('chat_hilos')) {
            Schema::create('chat_hilos', function (Blueprint $table) {
                $table->id();
                $table->foreignId('comprador_id')->constrained('compradores');
                $table->foreignId('fabricante_id')->constrained('fabricantes');
                $table->enum('referencia_tipo', ['consulta', 'cotizacion', 'orden'])->default('consulta');
                $table->unsignedBigInteger('referencia_id')->nullable();
                $table->string('referencia', 30)->comment('Texto visible: Consulta, CT-0001, OC-2612-001');
                $table->timestamp('ultimo_mensaje_at')->nullable();
                $table->timestamps();
                $table->softDeletes();
                $table->unique(['comprador_id', 'fabricante_id', 'referencia_tipo', 'referencia_id'], 'chat_hilos_unico');
            });
        }

        if (! Schema::hasTable('chat_mensajes')) {
            Schema::create('chat_mensajes', function (Blueprint $table) {
                $table->id();
                $table->foreignId('hilo_id')->constrained('chat_hilos')->cascadeOnDelete();
                $table->enum('emisor', ['comprador', 'fabricante']);
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->text('texto')->comment('Texto original escrito');
                $table->text('texto_publicado')->nullable()->comment('Texto que ve la contraparte (con datos ocultos si se aprobó)');
                $table->enum('estado', ['Publicado', 'Pendiente', 'Aprobado', 'Bloqueado'])->default('Publicado');
                $table->string('motivo', 80)->nullable()->comment('Motivo de la retención');
                $table->foreignId('revisado_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('revisado_at')->nullable();
                $table->timestamps();
                $table->softDeletes();
                $table->index(['hilo_id', 'id']);
                $table->index('estado');
            });
        }

        if (! Schema::hasTable('chat_apelaciones')) {
            Schema::create('chat_apelaciones', function (Blueprint $table) {
                $table->id();
                $table->foreignId('mensaje_id')->unique()->constrained('chat_mensajes')->cascadeOnDelete();
                $table->string('motivo', 500);
                $table->enum('estado', ['Pendiente', 'Aceptada', 'Rechazada'])->default('Pendiente');
                $table->foreignId('resuelta_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('resuelta_at')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        foreach (['chat_apelaciones', 'chat_mensajes', 'chat_hilos', 'ordenes', 'muestras', 'contraofertas',
            'cotizacion_escalas', 'cotizacion_variantes', 'cotizaciones', 'secuencias'] as $tabla) {
            Schema::dropIfExists($tabla);
        }
    }
};
