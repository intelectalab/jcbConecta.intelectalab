<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * F2-6 Atención y comunicación (P-49, P-50; diseño D-15 a D-21).
 *  - conocimiento y consultas_asistente: base del asistente de ayuda y registro de cada consulta.
 *  - plantillas_whatsapp y mensajes_whatsapp: plantilla por evento de aviso e historial de envíos.
 *  - users.whatsapp / whatsapp_aceptado_at: número del usuario y su aceptación (opt-in).
 *  - preferencias_notificacion.whatsapp: canal por evento (apagado por defecto).
 *  - consentimientos.documento admite «whatsapp».
 * Repetible: cada tabla y columna se crea solo si falta.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('conocimiento')) {
            Schema::create('conocimiento', function (Blueprint $table) {
                $table->id();
                $table->string('pregunta', 200)->comment('Título que ve el usuario');
                $table->string('palabras_clave', 500)->comment('Separadas por espacio o coma, sin tildes');
                $table->text('respuesta')->comment('Admite {videos}: límites de video de los planes');
                $table->enum('aplica_a', ['comprador', 'fabricante', 'ambos'])->default('ambos');
                $table->boolean('activo')->default(true);
                $table->unsignedSmallInteger('orden')->default(0);
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (! Schema::hasTable('consultas_asistente')) {
            Schema::create('consultas_asistente', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->nullableMorphs('empresa');
                $table->string('pregunta', 500);
                $table->foreignId('conocimiento_id')->nullable()->comment('Respuesta dada; nulo = sin respuesta')->constrained('conocimiento')->nullOnDelete();
                $table->boolean('util')->nullable()->comment('¿Te sirvió?');
                $table->foreignId('ticket_id')->nullable()->comment('Derivada a un asesor')->constrained('tickets')->nullOnDelete();
                $table->timestamps();
                $table->index('created_at');
            });
        }

        if (! Schema::hasTable('plantillas_whatsapp')) {
            Schema::create('plantillas_whatsapp', function (Blueprint $table) {
                $table->id();
                $table->string('evento', 60)->unique()->comment('Evento de aviso (config/notificaciones.php)');
                $table->string('nombre_meta', 100)->comment('Nombre de la plantilla aprobada en Meta');
                $table->string('idioma', 10)->default('es');
                $table->string('texto', 1000)->comment('Admite {nombre} y {aviso}');
                $table->boolean('activo')->default(false);
                $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('mensajes_whatsapp')) {
            Schema::create('mensajes_whatsapp', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->nullable()->comment('Nulo = mensaje de prueba de JCB')->constrained('users')->nullOnDelete();
                $table->string('telefono', 20);
                $table->string('evento', 60)->nullable();
                $table->string('texto', 1200);
                $table->enum('estado', ['Simulado', 'Enviado', 'Fallido'])->index();
                $table->string('error', 500)->nullable();
                $table->string('id_meta', 120)->nullable();
                $table->boolean('prueba')->default(false)->comment('Enviado desde «Enviar mensaje de prueba»');
                $table->foreignId('enviado_por')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->index('created_at');
            });
        }

        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'whatsapp')) {
                $table->string('whatsapp', 20)->nullable()->after('email')->comment('Número en formato internacional (+58...)');
            }
            if (! Schema::hasColumn('users', 'whatsapp_aceptado_at')) {
                $table->timestamp('whatsapp_aceptado_at')->nullable()->after('whatsapp')->comment('Aceptó recibir WhatsApp; nulo = no recibe');
            }
        });

        if (! Schema::hasColumn('preferencias_notificacion', 'whatsapp')) {
            Schema::table('preferencias_notificacion', function (Blueprint $table) {
                $table->boolean('whatsapp')->default(false)->after('correo');
            });
        }

        $tipo = DB::selectOne("SELECT COLUMN_TYPE AS t FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'consentimientos' AND COLUMN_NAME = 'documento'")?->t;
        if ($tipo && ! str_contains($tipo, 'whatsapp')) {
            DB::statement("ALTER TABLE `consentimientos` MODIFY `documento` ENUM('terminos','privacidad','whatsapp') NOT NULL");
        }
    }

    public function down(): void
    {
        DB::table('consentimientos')->where('documento', 'whatsapp')->delete();
        DB::statement("ALTER TABLE `consentimientos` MODIFY `documento` ENUM('terminos','privacidad') NOT NULL");
        if (Schema::hasColumn('preferencias_notificacion', 'whatsapp')) {
            Schema::table('preferencias_notificacion', fn (Blueprint $table) => $table->dropColumn('whatsapp'));
        }
        Schema::table('users', function (Blueprint $table) {
            foreach (['whatsapp_aceptado_at', 'whatsapp'] as $c) {
                if (Schema::hasColumn('users', $c)) {
                    $table->dropColumn($c);
                }
            }
        });
        Schema::dropIfExists('mensajes_whatsapp');
        Schema::dropIfExists('plantillas_whatsapp');
        Schema::dropIfExists('consultas_asistente');
        Schema::dropIfExists('conocimiento');
    }
};
