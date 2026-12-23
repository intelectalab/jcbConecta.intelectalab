<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Pedidos de la reunión del 22/12/2026:
 *  - V1 (D-26): registro con teléfono, cargo del contacto y, para el fabricante, cuenta bancaria, foto del local y
 *    carta de responsabilidad. Incluye lo que traen los documentos de ejemplo del cliente: cuenta de detracciones,
 *    registro y logo de la marca.
 *  - V3 (D-27): prioridad y asunto en los casos; área, prioridad y orden en los tickets. Repetible.
 */
return new class extends Migration
{
    private const CUENTA = ['banco' => 80, 'cuenta_titular' => 160, 'cuenta_numero' => 30, 'cuenta_cci' => 20, 'cuenta_detracciones' => 20];

    private const DOCUMENTOS = [
        ['carta_responsabilidad', 'Carta de responsabilidad de productos y marcas', true, 4],
        ['constancia_cuenta', 'Constancia o estado de cuenta bancaria', false, 5],
        ['constancia_detracciones', 'Constancia de la cuenta de detracciones (Banco de la Nación)', false, 6],
        ['registro_marca', 'Registro de marca o autorización de uso (Indecopi)', false, 7],
        ['logo_marca', 'Logo de la marca', false, 8],
    ];

    public function up(): void
    {
        foreach (['compradores', 'fabricantes'] as $tabla) {
            if (! Schema::hasColumn($tabla, 'contacto_cargo')) {
                Schema::table($tabla, fn (Blueprint $t) => $t->string('contacto_cargo', 80)->nullable()->after('contacto'));
            }
        }
        if (! Schema::hasColumn('fabricantes', 'banco')) {
            Schema::table('fabricantes', function (Blueprint $t) {
                $previa = 'telefono';
                foreach (self::CUENTA as $campo => $largo) {
                    $t->string($campo, $largo)->nullable()->after($previa);
                    $previa = $campo;
                }
                $t->enum('cuenta_moneda', ['PEN', 'USD'])->nullable()->after($previa);
            });
        }
        if (! Schema::hasColumn('casos', 'prioridad')) {
            Schema::table('casos', function (Blueprint $t) {
                $t->string('asunto', 40)->nullable()->after('tipo')->comment('Sobre qué es el caso: calidad, cantidad, demora...');
                $t->enum('prioridad', ['Baja', 'Media', 'Alta'])->default('Media')->after('asunto');
                $t->unsignedInteger('cantidad_afectada')->nullable()->after('motivo');
            });
        }
        if (! Schema::hasColumn('tickets', 'prioridad')) {
            Schema::table('tickets', function (Blueprint $t) {
                $t->string('area', 40)->default('Otra consulta')->after('asunto');
                $t->enum('prioridad', ['Baja', 'Media', 'Alta'])->default('Media')->after('area');
                $t->foreignId('orden_id')->nullable()->after('prioridad')->constrained('ordenes')->nullOnDelete();
            });
        }

        DB::table('tipos_documento')->where('clave', 'fotos_taller')
            ->update(['nombre' => 'Foto de la fábrica, taller o tienda', 'obligatorio_registro' => true, 'updated_at' => now()]);
        foreach (['muestras_producto' => 9, 'referencias_fabricante' => 10, 'declaracion_cumplimiento' => 11] as $clave => $orden) {
            DB::table('tipos_documento')->where('clave', $clave)->update(['orden' => $orden]);
        }
        foreach (self::DOCUMENTOS as [$clave, $nombre, $obligatorio, $orden]) {
            if (! DB::table('tipos_documento')->where('clave', $clave)->exists()) {
                DB::table('tipos_documento')->insert(['clave' => $clave, 'aplica_a' => 'fabricante', 'nombre' => $nombre,
                    'obligatorio_registro' => $obligatorio, 'orden' => $orden, 'created_at' => now(), 'updated_at' => now()]);
            }
        }
    }

    public function down(): void
    {
        $tipos = DB::table('tipos_documento')->whereIn('clave', array_column(self::DOCUMENTOS, 0));
        DB::table('empresa_documentos')->whereIn('tipo_documento_id', (clone $tipos)->pluck('id'))->delete();
        $tipos->delete();
        DB::table('tipos_documento')->where('clave', 'fotos_taller')
            ->update(['nombre' => 'Fotos del taller y maquinaria', 'obligatorio_registro' => false]);
        foreach (['muestras_producto' => 4, 'referencias_fabricante' => 5, 'declaracion_cumplimiento' => 6] as $clave => $orden) {
            DB::table('tipos_documento')->where('clave', $clave)->update(['orden' => $orden]);
        }
        Schema::table('tickets', function (Blueprint $t) {
            $t->dropConstrainedForeignId('orden_id');
            $t->dropColumn(['area', 'prioridad']);
        });
        Schema::table('casos', fn (Blueprint $t) => $t->dropColumn(['asunto', 'prioridad', 'cantidad_afectada']));
        Schema::table('fabricantes', fn (Blueprint $t) => $t->dropColumn([...array_keys(self::CUENTA), 'cuenta_moneda', 'contacto_cargo']));
        Schema::table('compradores', fn (Blueprint $t) => $t->dropColumn('contacto_cargo'));
    }
};
