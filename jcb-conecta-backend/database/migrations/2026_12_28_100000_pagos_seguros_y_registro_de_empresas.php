<?php

use App\Support\Operacion;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Actualización del 24 y 25/12/2026. Repetible.
 *  - D-31 (E52 a E57): quién verificó, confirmó y vinculó cada anticipo; número de operación único; monto recibido del
 *    saldo; estado «Observado». En ADVANCE CONTROL, Finanzas verifica y Gerencia confirma.
 *  - D-32: datos personales del representante, dirección y rubro del comprador, carta del comprador y tercera aceptación.
 *  - D-33: enlace de primer acceso con vigencia propia (72 horas).
 */
return new class extends Migration
{
    private const ESTADOS = ['Pendiente', 'En verificación', 'Observado', 'Confirmado', 'Comprometido', 'Aplicado', 'Reembolsado', 'Cerrado'];

    private const PERSONA = ['contacto_nombres' => 80, 'contacto_apellidos' => 80, 'contacto_pais' => 40, 'contacto_tipo_documento' => 30, 'contacto_documento' => 30];

    private const DOCUMENTOS = [
        ['carta_comprador', 'Carta de responsabilidad de servicios', true, 3],
        ['foto_local', 'Foto de la tienda o local', false, 4],
    ];

    public function up(): void
    {
        if (! Schema::hasColumn('anticipos', 'referencia_clave')) {
            Schema::table('anticipos', function (Blueprint $t) {
                $t->string('referencia_clave', 120)->nullable()->after('referencia')->index()->comment('Número de operación sin signos ni espacios');
                $t->string('motivo_observacion', 300)->nullable()->after('estado');
                foreach (['verificado', 'confirmado', 'vinculado'] as $accion) {
                    $t->foreignId("{$accion}_por")->nullable()->constrained('users')->nullOnDelete();
                    $t->timestamp("{$accion}_at")->nullable();
                }
            });
            DB::table('anticipos')->orderBy('id')->each(fn ($a) => DB::table('anticipos')->where('id', $a->id)
                ->update(['referencia_clave' => Operacion::clave($a->referencia)]));
        }
        $this->estados(self::ESTADOS);

        if (! Schema::hasColumn('ordenes', 'saldo_monto')) {
            Schema::table('ordenes', function (Blueprint $t) {
                $t->decimal('saldo_monto', 14, 2)->nullable()->after('saldo_pagado_at')->comment('Monto recibido del saldo');
                $t->string('saldo_referencia_clave', 120)->nullable()->after('saldo_referencia')->index();
            });
            // Los saldos ya registrados conservan el monto con el que figuran en los estados de cuenta.
            DB::table('ordenes')->whereNotNull('saldo_pagado_at')->orderBy('id')->each(function ($o) {
                $pct = preg_match('/^(\d+)\s*%/', (string) $o->condicion_pago, $m) ? (int) $m[1] : 100;
                DB::table('ordenes')->where('id', $o->id)->update([
                    'saldo_monto' => round($o->total_comprador - round($o->total_comprador * $pct / 100, 2), 2),
                    'saldo_referencia_clave' => Operacion::clave($o->saldo_referencia) ?: null,
                ]);
            });
        }

        // Permisos: solo si JCB no los cambió antes en «Equipo y permisos».
        $this->nivel('finanzas', 'aprobar', 'editar');
        $this->nivel('compras', 'aprobar', 'ver');

        foreach (['compradores', 'fabricantes'] as $tabla) {
            if (! Schema::hasColumn($tabla, 'contacto_nombres')) {
                Schema::table($tabla, function (Blueprint $t) {
                    $previa = 'contacto';
                    foreach (self::PERSONA as $campo => $largo) {
                        $t->string($campo, $largo)->nullable()->after($previa);
                        $previa = $campo;
                    }
                });
            }
        }
        if (! Schema::hasColumn('compradores', 'direccion')) {
            Schema::table('compradores', function (Blueprint $t) {
                $t->string('rubro', 120)->nullable()->after('razon_social');
                $t->string('direccion', 200)->nullable()->after('ciudad');
            });
        }
        DB::statement("ALTER TABLE consentimientos MODIFY documento ENUM('terminos','privacidad','whatsapp','veracidad') NOT NULL");

        DB::table('tipos_documento')->where('clave', 'carta_responsabilidad')->update(['nombre' => 'Carta de responsabilidad de servicios', 'updated_at' => now()]);
        DB::table('tipos_documento')->where('clave', 'fotos_taller')->update(['nombre' => 'Foto del local o fábrica', 'updated_at' => now()]);
        DB::table('tipos_documento')->where('clave', 'referencias_comprador')->update(['orden' => 5]);
        foreach (self::DOCUMENTOS as [$clave, $nombre, $obligatorio, $orden]) {
            if (! DB::table('tipos_documento')->where('clave', $clave)->exists()) {
                DB::table('tipos_documento')->insert(['clave' => $clave, 'aplica_a' => 'comprador', 'nombre' => $nombre,
                    'obligatorio_registro' => $obligatorio, 'orden' => $orden, 'created_at' => now(), 'updated_at' => now()]);
            }
        }

        // Avisos nuevos por correo (E61): su plantilla de WhatsApp queda apagada hasta que Meta la apruebe.
        foreach (['solicitud_cotizacion', 'muestra'] as $evento) {
            if (! DB::table('plantillas_whatsapp')->where('evento', $evento)->exists()) {
                DB::table('plantillas_whatsapp')->insert(['evento' => $evento, 'nombre_meta' => "jcb_{$evento}", 'idioma' => 'es',
                    'texto' => 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', 'activo' => false, 'created_at' => now(), 'updated_at' => now()]);
            }
        }

        if (! Schema::hasTable('password_creation_tokens')) {
            Schema::create('password_creation_tokens', function (Blueprint $t) {
                $t->string('email')->primary();
                $t->string('token');
                $t->timestamp('created_at')->nullable();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('password_creation_tokens');
        DB::table('plantillas_whatsapp')->whereIn('evento', ['solicitud_cotizacion', 'muestra'])->delete();
        $tipos = DB::table('tipos_documento')->whereIn('clave', array_column(self::DOCUMENTOS, 0));
        DB::table('empresa_documentos')->whereIn('tipo_documento_id', (clone $tipos)->pluck('id'))->delete();
        $tipos->delete();
        DB::table('tipos_documento')->where('clave', 'carta_responsabilidad')->update(['nombre' => 'Carta de responsabilidad de productos y marcas']);
        DB::table('tipos_documento')->where('clave', 'fotos_taller')->update(['nombre' => 'Foto de la fábrica, taller o tienda']);
        DB::table('tipos_documento')->where('clave', 'referencias_comprador')->update(['orden' => 3]);
        DB::table('consentimientos')->where('documento', 'veracidad')->delete();
        DB::statement("ALTER TABLE consentimientos MODIFY documento ENUM('terminos','privacidad','whatsapp') NOT NULL");
        Schema::table('compradores', fn (Blueprint $t) => $t->dropColumn([...array_keys(self::PERSONA), 'rubro', 'direccion']));
        Schema::table('fabricantes', fn (Blueprint $t) => $t->dropColumn(array_keys(self::PERSONA)));
        $this->nivel('finanzas', 'editar', 'aprobar');
        $this->nivel('compras', 'ver', 'aprobar');
        Schema::table('ordenes', fn (Blueprint $t) => $t->dropColumn(['saldo_monto', 'saldo_referencia_clave']));
        DB::table('anticipos')->where('estado', 'Observado')->update(['estado' => 'Pendiente']);
        $this->estados(array_values(array_diff(self::ESTADOS, ['Observado'])));
        Schema::table('anticipos', function (Blueprint $t) {
            foreach (['verificado', 'confirmado', 'vinculado'] as $accion) {
                $t->dropConstrainedForeignId("{$accion}_por");
                $t->dropColumn("{$accion}_at");
            }
            $t->dropColumn(['referencia_clave', 'motivo_observacion']);
        });
    }

    private function estados(array $estados): void
    {
        DB::statement("ALTER TABLE anticipos MODIFY estado ENUM('".implode("','", $estados)."') NOT NULL DEFAULT 'Pendiente'");
    }

    private function nivel(string $rol, string $de, string $a): void
    {
        DB::table('rol_modulo')->where('nivel', $de)->where('rol_id', DB::table('roles')->where('clave', $rol)->value('id'))
            ->where('modulo_id', DB::table('modulos')->where('clave', 'advance')->value('id'))->update(['nivel' => $a]);
    }
};
