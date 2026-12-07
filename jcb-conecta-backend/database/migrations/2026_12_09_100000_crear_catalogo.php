<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * E2 - Catálogo: categorías, productos, imágenes, variantes (color x talla con stock),
 * favoritos y vistas de producto. Además, la columna "pantalla" de configuración
 * (los pesos de recomendación se editan en la pantalla Recomendaciones).
 * Repetible: cada tabla o columna se crea solo si no existe.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('categorias')) {
            Schema::create('categorias', function (Blueprint $table) {
                $table->id();
                $table->string('nombre', 60)->unique();
                $table->boolean('activa')->default(true);
                $table->unsignedSmallInteger('orden')->default(0);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('productos')) {
            Schema::create('productos', function (Blueprint $table) {
                $table->id();
                $table->foreignId('fabricante_id')->constrained('fabricantes');
                $table->foreignId('categoria_id')->constrained('categorias');
                $table->string('nombre', 160);
                $table->decimal('precio_unitario', 10, 2);
                $table->boolean('precio_incluye_impuesto')->default(false);
                $table->char('moneda', 3)->default('USD');
                $table->unsignedInteger('pedido_minimo');
                $table->string('tallas', 60)->nullable()->comment('Rango de tallas a mostrar, p. ej. S–XL');
                $table->string('video_ruta', 255)->nullable()->comment('Disco privado');
                $table->string('video_mime', 60)->nullable();
                $table->unsignedInteger('video_duracion_segundos')->nullable();
                $table->string('composicion', 160)->nullable();
                $table->string('gramaje', 60)->nullable();
                $table->string('tejido', 80)->nullable();
                $table->string('cuidado', 160)->nullable();
                $table->unsignedInteger('capacidad_mensual')->nullable()->comment('Unidades por mes declaradas por el fabricante');
                $table->unsignedSmallInteger('dias_produccion')->nullable();
                $table->enum('estado', ['En revisión', 'Publicado', 'Rechazado', 'Pausado'])->default('En revisión');
                $table->string('motivo_rechazo', 255)->nullable();
                $table->timestamp('publicado_at')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->unsignedBigInteger('updated_by')->nullable();
                $table->timestamps();
                $table->softDeletes();
                $table->index(['estado', 'categoria_id']);
            });
        }

        if (! Schema::hasTable('producto_imagenes')) {
            Schema::create('producto_imagenes', function (Blueprint $table) {
                $table->id();
                $table->foreignId('producto_id')->constrained('productos')->cascadeOnDelete();
                $table->string('ruta', 255)->comment('Disco privado');
                $table->string('mime', 60);
                $table->unsignedTinyInteger('orden')->default(0)->comment('0 = principal');
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('producto_variantes')) {
            Schema::create('producto_variantes', function (Blueprint $table) {
                $table->id();
                $table->foreignId('producto_id')->constrained('productos')->cascadeOnDelete();
                $table->string('color', 40);
                $table->string('talla', 20);
                $table->unsignedInteger('stock')->default(0)->comment('Stock declarado por el fabricante');
                $table->timestamps();
                $table->softDeletes();
                $table->index(['producto_id', 'color', 'talla']);
            });
        }

        if (! Schema::hasTable('favoritos')) {
            Schema::create('favoritos', function (Blueprint $table) {
                $table->id();
                $table->foreignId('comprador_id')->constrained('compradores')->cascadeOnDelete();
                $table->foreignId('producto_id')->constrained('productos')->cascadeOnDelete();
                $table->timestamps();
                $table->unique(['comprador_id', 'producto_id']);
            });
        }

        if (! Schema::hasTable('producto_vistas')) {
            Schema::create('producto_vistas', function (Blueprint $table) {
                $table->id();
                $table->foreignId('producto_id')->constrained('productos')->cascadeOnDelete();
                $table->foreignId('comprador_id')->nullable()->constrained('compradores')->nullOnDelete();
                $table->timestamp('fecha')->useCurrent();
                $table->index(['producto_id', 'fecha']);
            });
        }

        if (! Schema::hasColumn('configuracion', 'pantalla')) {
            Schema::table('configuracion', function (Blueprint $table) {
                $table->string('pantalla', 40)->default('configuracion')->after('grupo')
                    ->comment('Pantalla donde se edita el parámetro');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('configuracion', 'pantalla')) {
            Schema::table('configuracion', fn (Blueprint $t) => $t->dropColumn('pantalla'));
        }
        foreach (['producto_vistas', 'favoritos', 'producto_variantes', 'producto_imagenes', 'productos', 'categorias'] as $tabla) {
            Schema::dropIfExists($tabla);
        }
    }
};
