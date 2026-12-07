<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** E4 - Módulos de órdenes, anticipos, recepción y planificación, y permisos por rol. Repetible. */
return new class extends Migration
{
    private const MODULOS = [
        ['clave' => 'ordenes', 'nombre' => 'Órdenes', 'ruta' => '/ordenes', 'icono' => 'ShieldCheck'],
        ['clave' => 'mis_ordenes', 'nombre' => 'Mis órdenes', 'ruta' => '/mis-ordenes', 'icono' => 'ShieldCheck'],
        ['clave' => 'advance', 'nombre' => 'ADVANCE CONTROL', 'ruta' => '/advance-control', 'icono' => 'Banknote'],
        ['clave' => 'mis_anticipos', 'nombre' => 'Mis anticipos', 'ruta' => '/mis-anticipos', 'icono' => 'Banknote'],
        ['clave' => 'recepcion', 'nombre' => 'Recepción y logística', 'ruta' => '/recepcion', 'icono' => 'Truck'],
        ['clave' => 'planificacion', 'nombre' => 'Planificación', 'ruta' => '/planificacion', 'icono' => 'CalendarRange'],
    ];

    /** Parámetros del costeo referencial de la orden (P-23). */
    private const CONFIGURACION = [
        ['clave' => 'costeo_kg_prenda', 'valor' => '0.28', 'tipo' => 'decimal', 'grupo' => 'Costeo referencial', 'pantalla' => 'configuracion', 'etiqueta' => 'Peso promedio por prenda (kg)', 'descripcion' => 'Se usa para estimar el flete de la orden.', 'minimo' => 0.01, 'maximo' => 20, 'orden' => 60],
        ['clave' => 'costeo_flete_kg', 'valor' => '4.2', 'tipo' => 'decimal', 'grupo' => 'Costeo referencial', 'pantalla' => 'configuracion', 'etiqueta' => 'Flete internacional por kg (US$)', 'descripcion' => null, 'minimo' => 0, 'maximo' => 1000, 'orden' => 61],
        ['clave' => 'costeo_seguro_pct', 'valor' => '0.5', 'tipo' => 'decimal', 'grupo' => 'Costeo referencial', 'pantalla' => 'configuracion', 'etiqueta' => 'Seguro de la carga (% del valor)', 'descripcion' => null, 'minimo' => 0, 'maximo' => 20, 'orden' => 62],
    ];

    /** [rol, módulo, sección, orden de sección, orden, título si difiere] */
    private const PERMISOS = [
        ['administrador', 'ordenes', 'Operación', 1, 22], ['gerencia', 'ordenes', 'Operación', 1, 22], ['comercial', 'ordenes', 'Operación', 1, 22],
        ['finanzas', 'ordenes', 'Operación', 1, 22], ['compras', 'ordenes', 'Operación', 1, 22], ['exportaciones', 'ordenes', 'Operación', 1, 22],
        ['almacen', 'ordenes', 'Operación', 1, 22],
        ['administrador', 'planificacion', 'Operación', 1, 23], ['gerencia', 'planificacion', 'Operación', 1, 23], ['compras', 'planificacion', 'Operación', 1, 23],
        ['administrador', 'advance', 'Operación', 1, 25], ['gerencia', 'advance', 'Operación', 1, 25], ['finanzas', 'advance', 'Operación', 1, 25], ['compras', 'advance', 'Operación', 1, 25],
        ['administrador', 'recepcion', 'Operación', 1, 40], ['gerencia', 'recepcion', 'Operación', 1, 40], ['almacen', 'recepcion', 'Operación', 1, 40], ['exportaciones', 'recepcion', 'Operación', 1, 40],
        ['comprador', 'mis_ordenes', 'Mis compras', 2, 15], ['comprador', 'mis_anticipos', 'Mis compras', 2, 30],
        ['fabricante', 'mis_ordenes', 'Mi taller', 1, 50], ['fabricante', 'planificacion', 'Mi taller', 1, 55, 'Planificación y capacidad'],
    ];

    public function up(): void
    {
        $ahora = now();
        foreach (self::MODULOS as $m) {
            DB::table('modulos')->updateOrInsert(['clave' => $m['clave']], $m + ['activo' => true, 'created_at' => $ahora, 'updated_at' => $ahora]);
        }
        foreach (self::CONFIGURACION as $p) {
            $datos = $p + ['updated_at' => $ahora];
            if (DB::table('configuracion')->where('clave', $p['clave'])->exists()) {
                unset($datos['valor']);
                DB::table('configuracion')->where('clave', $p['clave'])->update($datos);
            } else {
                DB::table('configuracion')->insert($datos + ['created_at' => $ahora]);
            }
        }
        $roles = DB::table('roles')->pluck('id', 'clave');
        $modulos = DB::table('modulos')->pluck('id', 'clave');
        foreach (self::PERMISOS as $p) {
            [$rol, $modulo, $seccion, $ordenSeccion, $orden] = $p;
            DB::table('rol_modulo')->updateOrInsert(['rol_id' => $roles[$rol], 'modulo_id' => $modulos[$modulo]],
                ['seccion' => $seccion, 'orden_seccion' => $ordenSeccion, 'orden' => $orden, 'titulo' => $p[5] ?? null, 'created_at' => $ahora, 'updated_at' => $ahora]);
        }
    }

    public function down(): void
    {
        $ids = DB::table('modulos')->whereIn('clave', array_column(self::MODULOS, 'clave'))->pluck('id');
        DB::table('rol_modulo')->whereIn('modulo_id', $ids)->delete();
        DB::table('modulos')->whereIn('id', $ids)->delete();
        DB::table('configuracion')->whereIn('clave', array_column(self::CONFIGURACION, 'clave'))->delete();
    }
};
