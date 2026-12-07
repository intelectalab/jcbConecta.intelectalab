<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * E1 - Planes (membresías), compradores, fabricantes, invitaciones, documentos de empresa,
 * evaluación de fabricantes, direcciones de entrega y solicitudes de cambio de plan.
 * Repetible: cada tabla se crea solo si no existe.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('planes')) {
            Schema::create('planes', function (Blueprint $table) {
                $table->id();
                $table->enum('tipo', ['comprador', 'fabricante']);
                $table->string('nombre', 60);
                $table->decimal('precio_mensual', 10, 2)->default(0);
                $table->boolean('precio_incluye_impuesto')->default(false);
                $table->char('moneda', 3)->default('USD');
                $table->unsignedInteger('limite_cotizaciones_mes')->nullable()->comment('Nulo = sin límite');
                $table->unsignedInteger('limite_productos')->nullable()->comment('Nulo = sin límite');
                $table->unsignedInteger('video_max_segundos')->nullable();
                $table->unsignedTinyInteger('nivel_recomendacion')->nullable()->comment('Fabricante: 1 a 3');
                $table->string('recomendaciones', 40)->nullable()->comment('Comprador: Básicas, Ampliadas, Prioritarias');
                $table->unsignedInteger('capacidad_mensual')->nullable()->comment('Fabricante: unidades por mes');
                $table->string('descripcion', 255)->nullable();
                $table->unsignedSmallInteger('orden')->default(0);
                $table->unsignedBigInteger('updated_by')->nullable();
                $table->timestamps();
                $table->unique(['tipo', 'nombre']);
            });
        }

        if (! Schema::hasTable('compradores')) {
            Schema::create('compradores', function (Blueprint $table) {
                $table->id();
                $table->string('razon_social', 160);
                $table->string('rif', 30)->comment('RIF u otro identificador fiscal');
                $table->string('pais', 60);
                $table->string('ciudad', 80);
                $table->string('contacto', 120);
                $table->string('correo', 160)->nullable();
                $table->string('telefono', 40)->nullable();
                $table->foreignId('plan_id')->constrained('planes');
                $table->foreignId('plan_base_id')->nullable()->constrained('planes')->comment('Plan al que vuelve al vencer un premio');
                $table->date('premio_hasta')->nullable();
                $table->enum('estado', ['Pendiente', 'Activo', 'Suspendido'])->default('Pendiente');
                $table->date('fecha_alta');
                $table->unsignedBigInteger('created_by')->nullable();
                $table->unsignedBigInteger('updated_by')->nullable();
                $table->timestamps();
                $table->softDeletes();
                $table->index('rif');
                $table->index('estado');
            });
        }

        if (! Schema::hasTable('fabricantes')) {
            Schema::create('fabricantes', function (Blueprint $table) {
                $table->id();
                $table->string('razon_social', 160);
                $table->string('ruc', 20)->nullable();
                $table->string('rubro', 120);
                $table->string('punto_produccion', 200)->nullable();
                $table->string('ciudad', 80)->nullable();
                $table->string('contacto', 120)->nullable();
                $table->string('correo', 160)->nullable();
                $table->string('telefono', 40)->nullable();
                $table->foreignId('plan_id')->constrained('planes');
                $table->foreignId('plan_base_id')->nullable()->constrained('planes');
                $table->date('premio_hasta')->nullable();
                $table->enum('estado', ['Invitado', 'En revisión', 'Aprobado', 'Suspendido', 'Rechazado'])->default('En revisión');
                $table->date('fecha_alta');
                $table->unsignedBigInteger('created_by')->nullable();
                $table->unsignedBigInteger('updated_by')->nullable();
                $table->timestamps();
                $table->softDeletes();
                $table->index('ruc');
                $table->index('estado');
            });
        }

        if (! Schema::hasTable('invitaciones')) {
            Schema::create('invitaciones', function (Blueprint $table) {
                $table->id();
                $table->foreignId('fabricante_id')->constrained('fabricantes')->cascadeOnDelete();
                $table->string('correo', 160);
                $table->string('token_hash', 64)->unique();
                $table->timestamp('vence_at');
                $table->timestamp('usada_at')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('tipos_documento')) {
            Schema::create('tipos_documento', function (Blueprint $table) {
                $table->id();
                $table->string('clave', 40)->unique();
                $table->enum('aplica_a', ['comprador', 'fabricante']);
                $table->string('nombre', 120);
                $table->boolean('obligatorio_registro')->default(false);
                $table->unsignedSmallInteger('orden')->default(0);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('empresa_documentos')) {
            Schema::create('empresa_documentos', function (Blueprint $table) {
                $table->id();
                $table->morphs('documentable');
                $table->foreignId('tipo_documento_id')->constrained('tipos_documento');
                $table->string('ruta', 255)->comment('Ruta en el disco privado');
                $table->string('nombre_original', 200);
                $table->string('mime', 100);
                $table->unsignedInteger('tamano')->comment('Bytes');
                $table->enum('estado', ['Pendiente', 'Verificado'])->default('Pendiente');
                $table->foreignId('verificado_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('verificado_at')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->unsignedBigInteger('updated_by')->nullable();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('evaluacion_criterios')) {
            Schema::create('evaluacion_criterios', function (Blueprint $table) {
                $table->id();
                $table->string('clave', 40)->unique();
                $table->string('nombre', 120);
                $table->unsignedSmallInteger('orden')->default(0);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('fabricante_evaluaciones')) {
            Schema::create('fabricante_evaluaciones', function (Blueprint $table) {
                $table->id();
                $table->foreignId('fabricante_id')->constrained('fabricantes')->cascadeOnDelete();
                $table->foreignId('criterio_id')->constrained('evaluacion_criterios');
                $table->unsignedTinyInteger('puntaje')->comment('1 a 5');
                $table->foreignId('evaluado_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->unique(['fabricante_id', 'criterio_id']);
            });
        }

        if (! Schema::hasTable('direcciones_entrega')) {
            Schema::create('direcciones_entrega', function (Blueprint $table) {
                $table->id();
                $table->foreignId('comprador_id')->constrained('compradores')->cascadeOnDelete();
                $table->string('nombre', 120);
                $table->string('direccion', 255)->nullable()->comment('Dirección y ciudad');
                $table->boolean('principal')->default(false);
                $table->unsignedBigInteger('created_by')->nullable();
                $table->unsignedBigInteger('updated_by')->nullable();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('solicitudes_plan')) {
            Schema::create('solicitudes_plan', function (Blueprint $table) {
                $table->id();
                $table->morphs('empresa');
                $table->foreignId('plan_actual_id')->constrained('planes');
                $table->foreignId('plan_id')->constrained('planes')->comment('Plan solicitado');
                $table->enum('estado', ['Pendiente', 'Aplicada', 'Rechazada'])->default('Pendiente');
                $table->string('referencia_pago', 120)->nullable();
                $table->string('nota', 255)->nullable();
                $table->foreignId('solicitado_por')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('resuelto_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('resuelto_at')->nullable();
                $table->timestamps();
                $table->index('estado');
            });
        }

        // Llaves foráneas de usuarios hacia su empresa (las columnas se crearon en E0).
        Schema::table('users', function (Blueprint $table) {
            if (! $this->tieneLlave('users', 'users_comprador_id_foreign')) {
                $table->foreign('comprador_id')->references('id')->on('compradores');
            }
            if (! $this->tieneLlave('users', 'users_fabricante_id_foreign')) {
                $table->foreign('fabricante_id')->references('id')->on('fabricantes');
            }
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign('users_comprador_id_foreign');
            $table->dropForeign('users_fabricante_id_foreign');
        });
        foreach (['solicitudes_plan', 'direcciones_entrega', 'fabricante_evaluaciones', 'evaluacion_criterios',
            'empresa_documentos', 'tipos_documento', 'invitaciones', 'fabricantes', 'compradores', 'planes'] as $tabla) {
            Schema::dropIfExists($tabla);
        }
    }

    private function tieneLlave(string $tabla, string $nombre): bool
    {
        return collect(Schema::getForeignKeys($tabla))->contains(fn ($fk) => $fk['name'] === $nombre);
    }
};
