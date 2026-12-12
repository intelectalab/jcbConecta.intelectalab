<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * F2-5 Membresías y publicidad (P-43 a P-46, P-48; flujo 3.1; diseño D-6 a D-14).
 *  - tipos_cambio: US$ → S/ que registra Finanzas (P-44).
 *  - cupones: descuentos de membresía (P-46).
 *  - cobros: pagos por transferencia con voucher, de membresía o de publicidad (reemplaza a solicitudes_plan).
 *  - plan_hasta en compradores y fabricantes: vencimiento del plan pagado (D-7).
 *  - espacios_publicidad y contrataciones_publicidad (P-48).
 * Repetible: cada tabla y columna se crea solo si falta.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('tipos_cambio')) {
            Schema::create('tipos_cambio', function (Blueprint $table) {
                $table->id();
                $table->date('fecha')->unique();
                $table->decimal('valor', 8, 4)->comment('Soles por 1 US$');
                $table->foreignId('registrado_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('cupones')) {
            Schema::create('cupones', function (Blueprint $table) {
                $table->id();
                $table->string('codigo', 30)->unique()->comment('En mayúsculas');
                $table->string('descripcion', 160);
                $table->decimal('porcentaje', 5, 2);
                $table->date('desde')->nullable();
                $table->date('hasta')->nullable();
                $table->unsignedInteger('usos_maximos')->nullable()->comment('Empresas distintas; nulo = sin límite');
                $table->enum('aplica_a', ['comprador', 'fabricante', 'ambos'])->default('ambos');
                $table->boolean('todos_los_cobros')->default(false)->comment('La misma empresa lo puede usar en cada pago');
                $table->boolean('activo')->default(true);
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('cobros')) {
            Schema::create('cobros', function (Blueprint $table) {
                $table->id();
                $table->string('codigo', 20)->unique()->comment('CB-0001');
                $table->morphs('empresa');
                $table->enum('concepto', ['membresia', 'publicidad']);
                $table->foreignId('plan_id')->nullable()->comment('Plan pagado (membresía)')->constrained('planes');
                $table->foreignId('plan_actual_id')->nullable()->comment('Plan que tenía al pedirlo')->constrained('planes');
                $table->unsignedTinyInteger('meses')->nullable();
                $table->decimal('precio', 10, 2)->comment('US$ sin impuesto: precio × meses o precio por día × días');
                $table->foreignId('cupon_id')->nullable()->constrained('cupones');
                $table->decimal('descuento', 10, 2)->default(0);
                $table->decimal('monto', 10, 2)->comment('US$ a pagar');
                $table->char('moneda', 3)->default('USD')->comment('USD o PEN');
                $table->decimal('tipo_cambio', 8, 4)->nullable()->comment('Usado si se paga en soles');
                $table->decimal('monto_moneda', 12, 2)->comment('Monto en la moneda de pago');
                $table->enum('medio', ['transferencia', 'tarjeta'])->default('transferencia');
                $table->enum('estado', ['Pendiente', 'Aprobado', 'Rechazado', 'Anulado'])->default('Pendiente')->index();
                $table->string('referencia', 120)->nullable();
                $table->date('fecha_pago')->nullable();
                $table->string('comprobante_ruta', 255)->nullable()->comment('Disco privado');
                $table->string('comprobante_mime', 100)->nullable();
                $table->string('comprobante_nombre', 200)->nullable();
                $table->string('pasarela_id', 120)->nullable()->comment('Reservado para la pasarela (P-43)');
                $table->string('nota', 255)->nullable()->comment('Motivo del rechazo');
                $table->date('vigente_desde')->nullable()->comment('Membresía: periodo que cubrió al aprobarse');
                $table->date('vigente_hasta')->nullable();
                $table->foreignId('solicitado_por')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('resuelto_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('resuelto_at')->nullable();
                $table->foreignId('solicitud_plan_id')->nullable()->unique()->comment('Copia de una solicitud de la Fase 1')->constrained('solicitudes_plan');
                $table->timestamps();
                $table->softDeletes();
            });
        }

        foreach (['compradores', 'fabricantes'] as $tabla) {
            if (! Schema::hasColumn($tabla, 'plan_hasta')) {
                Schema::table($tabla, function (Blueprint $table) {
                    $table->date('plan_hasta')->nullable()->after('plan_base_id')->comment('Vence el plan pagado; nulo = no vence');
                });
            }
        }

        if (! Schema::hasTable('espacios_publicidad')) {
            Schema::create('espacios_publicidad', function (Blueprint $table) {
                $table->id();
                $table->enum('ubicacion', ['banner', 'categoria', 'busqueda'])->unique();
                $table->string('nombre', 120);
                $table->string('descripcion', 255)->nullable();
                $table->unsignedSmallInteger('cupos')->comment('Marcas a la vez (por categoría, si es por categoría)');
                $table->decimal('precio_dia', 10, 2)->comment('US$ sin impuesto');
                $table->boolean('activo')->default(true);
                $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('contrataciones_publicidad')) {
            Schema::create('contrataciones_publicidad', function (Blueprint $table) {
                $table->id();
                $table->string('codigo', 20)->unique()->comment('PB-0001');
                $table->foreignId('espacio_id')->constrained('espacios_publicidad');
                $table->foreignId('fabricante_id')->constrained('fabricantes');
                $table->foreignId('categoria_id')->nullable()->comment('Solo en el destacado por categoría')->constrained('categorias');
                $table->date('desde');
                $table->date('hasta');
                $table->unsignedSmallInteger('dias');
                $table->decimal('precio_dia', 10, 2);
                $table->foreignId('cobro_id')->nullable()->constrained('cobros');
                $table->enum('estado', ['Solicitado', 'Aprobado', 'Activo', 'Vencido', 'Rechazado', 'Cancelado'])->default('Solicitado')->index();
                $table->unsignedSmallInteger('orden')->nullable()->comment('Lo fija JCB; nulo = rota');
                $table->string('nota', 255)->nullable();
                $table->foreignId('solicitado_por')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('resuelto_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('resuelto_at')->nullable();
                $table->timestamps();
                $table->softDeletes();
                $table->index(['espacio_id', 'desde', 'hasta']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('contrataciones_publicidad');
        Schema::dropIfExists('espacios_publicidad');
        foreach (['compradores', 'fabricantes'] as $tabla) {
            if (Schema::hasColumn($tabla, 'plan_hasta')) {
                Schema::table($tabla, fn (Blueprint $table) => $table->dropColumn('plan_hasta'));
            }
        }
        Schema::dropIfExists('cobros');
        Schema::dropIfExists('cupones');
        Schema::dropIfExists('tipos_cambio');
    }
};
