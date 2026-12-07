<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * E4 - Seguimiento de órdenes: anticipos (ADVANCE CONTROL), plan de hitos TRADE PROTECT,
 * evidencias de producción, términos aceptados, incidencias, recepción en JCB y calificaciones.
 * Agrega el registro del pago del saldo a la orden y crea el plan de hitos de las órdenes existentes.
 * Repetible.
 */
return new class extends Migration
{
    /** Desfase (días) de cada hito sobre un plazo de 24 días; se escala con el plazo de la orden. */
    private const DESFASES = [1 => 0, 2 => 3, 3 => 10, 4 => 14, 5 => 17, 6 => 24];

    public function up(): void
    {
        Schema::table('ordenes', function (Blueprint $table) {
            if (! Schema::hasColumn('ordenes', 'saldo_pagado_at')) {
                $table->timestamp('saldo_pagado_at')->nullable()->after('hito_actual');
                $table->string('saldo_referencia', 120)->nullable()->after('saldo_pagado_at');
            }
        });

        if (! Schema::hasTable('anticipos')) {
            Schema::create('anticipos', function (Blueprint $table) {
                $table->id();
                $table->string('codigo', 20)->unique();
                $table->foreignId('comprador_id')->constrained('compradores');
                $table->foreignId('orden_id')->nullable()->unique()->constrained('ordenes')->comment('Un anticipo se compromete a una sola orden');
                $table->foreignId('orden_sugerida_id')->nullable()->constrained('ordenes')->comment('Orden que indicó el comprador al registrar');
                $table->decimal('monto', 12, 2);
                $table->char('moneda', 3)->default('USD');
                $table->string('referencia', 120);
                $table->date('fecha_pago');
                $table->string('comprobante_ruta', 255)->nullable()->comment('Disco privado');
                $table->string('comprobante_mime', 100)->nullable();
                $table->string('comprobante_nombre', 200)->nullable();
                $table->enum('estado', ['Pendiente', 'En verificación', 'Confirmado', 'Comprometido', 'Aplicado', 'Reembolsado', 'Cerrado'])->default('Pendiente');
                $table->unsignedBigInteger('created_by')->nullable();
                $table->unsignedBigInteger('updated_by')->nullable();
                $table->timestamps();
                $table->softDeletes();
                $table->index('estado');
            });
        }

        if (! Schema::hasTable('orden_hitos')) {
            Schema::create('orden_hitos', function (Blueprint $table) {
                $table->id();
                $table->foreignId('orden_id')->constrained('ordenes')->cascadeOnDelete();
                $table->unsignedTinyInteger('numero')->comment('1 a 6');
                $table->date('fecha_plan');
                $table->timestamp('fecha_real')->nullable();
                $table->foreignId('registrado_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->unique(['orden_id', 'numero']);
            });
        }

        if (! Schema::hasTable('orden_evidencias')) {
            Schema::create('orden_evidencias', function (Blueprint $table) {
                $table->id();
                $table->foreignId('orden_id')->constrained('ordenes')->cascadeOnDelete();
                $table->unsignedTinyInteger('hito')->comment('Hito al que corresponde la evidencia');
                $table->enum('tipo', ['foto', 'video', 'documento']);
                $table->string('ruta', 255)->comment('Disco privado');
                $table->string('mime', 100);
                $table->string('nombre_original', 200);
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('orden_terminos')) {
            Schema::create('orden_terminos', function (Blueprint $table) {
                $table->id();
                $table->foreignId('orden_id')->constrained('ordenes')->cascadeOnDelete();
                $table->enum('parte', ['comprador', 'fabricante']);
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('aceptado_at');
                $table->string('ip', 45)->nullable();
                $table->timestamps();
                $table->unique(['orden_id', 'parte']);
            });
        }

        if (! Schema::hasTable('incidencias')) {
            Schema::create('incidencias', function (Blueprint $table) {
                $table->id();
                $table->foreignId('orden_id')->constrained('ordenes')->cascadeOnDelete();
                $table->string('descripcion', 1000);
                $table->enum('reportada_por', ['Comprador', 'JCB']);
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->enum('estado', ['Abierta', 'Resuelta'])->default('Abierta');
                $table->string('respuesta_fabricante', 1000)->nullable();
                $table->string('resolucion', 1000)->nullable();
                $table->foreignId('resuelta_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('resuelta_at')->nullable();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('recepciones')) {
            Schema::create('recepciones', function (Blueprint $table) {
                $table->id();
                $table->foreignId('orden_id')->unique()->constrained('ordenes')->cascadeOnDelete();
                $table->date('fecha');
                $table->unsignedInteger('bultos');
                $table->decimal('peso_kg', 10, 2);
                $table->enum('estado', ['Conforme', 'Con observaciones']);
                $table->string('observaciones', 1000)->nullable();
                $table->foreignId('registrado_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('calificaciones')) {
            Schema::create('calificaciones', function (Blueprint $table) {
                $table->id();
                $table->foreignId('orden_id')->unique()->constrained('ordenes')->cascadeOnDelete();
                $table->foreignId('fabricante_id')->constrained('fabricantes');
                $table->foreignId('comprador_id')->constrained('compradores');
                $table->unsignedTinyInteger('estrellas')->comment('1 a 5');
                $table->string('comentario', 1000)->nullable();
                $table->timestamps();
                $table->softDeletes();
                $table->index('fabricante_id');
            });
        }

        // Plan de hitos para las órdenes creadas en E3 (antes de existir esta tabla).
        foreach (DB::table('ordenes')->get(['id', 'created_at', 'plazo_dias']) as $o) {
            if (DB::table('orden_hitos')->where('orden_id', $o->id)->exists()) {
                continue;
            }
            $escala = ($o->plazo_dias ?: 24) / 24;
            foreach (self::DESFASES as $n => $d) {
                DB::table('orden_hitos')->insert([
                    'orden_id' => $o->id, 'numero' => $n,
                    'fecha_plan' => \Illuminate\Support\Carbon::parse($o->created_at)->addDays((int) round($d * $escala) + 2)->toDateString(),
                    'created_at' => now(), 'updated_at' => now(),
                ]);
            }
        }
    }

    public function down(): void
    {
        foreach (['calificaciones', 'recepciones', 'incidencias', 'orden_terminos', 'orden_evidencias', 'orden_hitos', 'anticipos'] as $t) {
            Schema::dropIfExists($t);
        }
        Schema::table('ordenes', fn (Blueprint $t) => $t->dropColumn(['saldo_pagado_at', 'saldo_referencia']));
    }
};
