<?php

use App\Services\ConfiguracionService;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Pendientes de la reunión del 22/12/2026. Repetible.
 *  - D-34: el saldo de una orden lo registra una persona y lo confirma otra.
 *  - D-35 (V7): carrito del comprador; al enviarlo, cada producto pasa a ser una cotización.
 *  - D-36 (V9): impuestos de Perú y Venezuela, sin tasa ni activar hasta que JCB las defina.
 *  - D-37 (V10): enlace temporal para pagar la membresía sin entrar a la plataforma.
 */
return new class extends Migration
{
    /** [país, nombre, base, nota] */
    private const TRIBUTOS = [
        ['Perú', 'IGV en la exportación', 'mercaderia', 'Por definir con el contador de JCB: si la venta sale como exportación o con IGV.'],
        ['Venezuela', 'Arancel de importación', 'cif', 'Depende de la partida arancelaria de la prenda. Por definir con el agente de aduana.'],
        ['Venezuela', 'Tasa por servicios de aduana', 'cif', 'Por definir con el agente de aduana.'],
        ['Venezuela', 'IVA de importación', 'cif_tributos', 'Se calcula sobre el valor en aduana más los tributos anteriores. Por definir con el agente de aduana.'],
    ];

    public function up(): void
    {
        if (! Schema::hasColumn('ordenes', 'saldo_registrado_at')) {
            Schema::table('ordenes', function (Blueprint $t) {
                $t->timestamp('saldo_registrado_at')->nullable()->after('hito_actual')->comment('Pago del saldo registrado; cuenta como cobrado desde saldo_pagado_at');
                $t->foreignId('saldo_registrado_por')->nullable()->after('saldo_registrado_at')->constrained('users')->nullOnDelete();
                $t->foreignId('saldo_confirmado_por')->nullable()->after('saldo_registrado_por')->constrained('users')->nullOnDelete();
            });
            // Los saldos ya pagados siguen confirmados.
            DB::table('ordenes')->whereNotNull('saldo_pagado_at')->update(['saldo_registrado_at' => DB::raw('saldo_pagado_at')]);
        }

        if (! Schema::hasTable('carrito_items')) {
            Schema::create('carrito_items', function (Blueprint $t) {
                $t->id();
                $t->foreignId('comprador_id')->constrained('compradores')->cascadeOnDelete();
                $t->foreignId('producto_id')->constrained('productos')->cascadeOnDelete();
                $t->unsignedInteger('cantidad');
                $t->json('variantes')->nullable()->comment('Cantidades por color y talla');
                $t->string('indicaciones', 1000)->nullable();
                $t->boolean('solicita_muestra')->default(false);
                $t->foreignId('agregado_por')->nullable()->constrained('users')->nullOnDelete();
                $t->timestamps();
                $t->unique(['comprador_id', 'producto_id']);
            });
        }

        if (! Schema::hasTable('tributos')) {
            Schema::create('tributos', function (Blueprint $t) {
                $t->id();
                $t->enum('pais', ['Perú', 'Venezuela']);
                $t->string('nombre', 80);
                $t->decimal('tasa', 6, 3)->nullable()->comment('Porcentaje; vacío mientras JCB no lo define');
                $t->enum('base', ['mercaderia', 'cif', 'cif_tributos'])->default('cif');
                $t->string('nota', 300)->nullable();
                $t->boolean('activo')->default(false);
                $t->unsignedSmallInteger('orden')->default(0);
                $t->timestamps();
                $t->unique(['pais', 'nombre']);
            });
        }

        if (! Schema::hasTable('enlaces_pago')) {
            Schema::create('enlaces_pago', function (Blueprint $t) {
                $t->id();
                $t->char('token_hash', 64)->unique();
                $t->string('empresa_type', 40);
                $t->unsignedBigInteger('empresa_id');
                $t->foreignId('plan_id')->constrained('planes');
                $t->unsignedTinyInteger('meses');
                $t->timestamp('expira_at')->nullable();
                $t->timestamp('usado_at')->nullable();
                $t->timestamp('anulado_at')->nullable();
                $t->foreignId('cobro_id')->nullable()->constrained('cobros')->nullOnDelete();
                $t->foreignId('creado_por')->nullable()->constrained('users')->nullOnDelete();
                $t->timestamps();
                $t->index(['empresa_type', 'empresa_id']);
            });
        }

        $ahora = now();
        $fechas = ['created_at' => $ahora, 'updated_at' => $ahora];
        foreach (self::TRIBUTOS as $i => [$pais, $nombre, $base, $nota]) {
            DB::table('tributos')->insertOrIgnore(compact('pais', 'nombre', 'base', 'nota') + ['orden' => $i + 1] + $fechas);
        }
        DB::table('configuracion')->insertOrIgnore(['clave' => 'enlace_pago_dias', 'valor' => '7', 'tipo' => 'entero', 'grupo' => 'Reglas de operación', 'pantalla' => 'configuracion',
            'etiqueta' => 'Vigencia del enlace de pago de la membresía (días)', 'descripcion' => 'Pasado este plazo se genera otro enlace.', 'minimo' => 1, 'maximo' => 60, 'orden' => 89] + $fechas);

        DB::table('modulos')->updateOrInsert(['clave' => 'carrito'], ['nombre' => 'Mi carrito', 'ruta' => '/carrito', 'icono' => 'ShoppingCart', 'activo' => true] + $fechas);
        $permiso = ['rol_id' => DB::table('roles')->where('clave', 'comprador')->value('id'), 'modulo_id' => DB::table('modulos')->where('clave', 'carrito')->value('id')];
        if ($permiso['rol_id']) {
            DB::table('rol_modulo')->insertOrIgnore($permiso + ['nivel' => 'editar', 'seccion' => 'Mis compras', 'orden_seccion' => 2, 'orden' => 5] + $fechas);
        }
        $this->olvidar();
    }

    public function down(): void
    {
        $id = DB::table('modulos')->where('clave', 'carrito')->value('id');
        DB::table('rol_modulo')->where('modulo_id', $id)->delete();
        DB::table('modulos')->where('id', $id)->delete();
        DB::table('configuracion')->where('clave', 'enlace_pago_dias')->delete();
        foreach (['enlaces_pago', 'tributos', 'carrito_items'] as $tabla) {
            Schema::dropIfExists($tabla);
        }
        Schema::table('ordenes', function (Blueprint $t) {
            $t->dropConstrainedForeignId('saldo_registrado_por');
            $t->dropConstrainedForeignId('saldo_confirmado_por');
            $t->dropColumn('saldo_registrado_at');
        });
        $this->olvidar();
    }

    private function olvidar(): void
    {
        ConfiguracionService::limpiarCache();
        foreach (DB::table('roles')->pluck('id') as $id) {
            cache()->forget("rol:{$id}:modulos");
            cache()->forget("rol:{$id}:niveles");
        }
    }
};
