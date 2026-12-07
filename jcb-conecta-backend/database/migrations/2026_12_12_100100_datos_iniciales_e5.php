<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** E5 - Ubicaciones del almacén, módulos de logística y finanzas, y permisos por rol. Repetible. */
return new class extends Migration
{
    /** Ubicaciones del prototipo. */
    private const UBICACIONES = [['A-01', false], ['A-02', false], ['B-01', false], ['B-02', false], ['C-01', false], ['Zona de despacho', true]];

    private const MODULOS = [
        ['clave' => 'pagos_fabricante', 'nombre' => 'Pagos y registro económico', 'ruta' => '/pagos-fabricante', 'icono' => 'Wallet'],
        ['clave' => 'almacen', 'nombre' => 'Almacén', 'ruta' => '/almacen', 'icono' => 'Warehouse'],
        ['clave' => 'envios', 'nombre' => 'Embalaje y envío', 'ruta' => '/embalaje-envio', 'icono' => 'PackageOpen'],
        ['clave' => 'estado_cuenta', 'nombre' => 'Estado de cuenta', 'ruta' => '/estado-cuenta', 'icono' => 'Receipt'],
        ['clave' => 'mis_proveedores', 'nombre' => 'Mis proveedores', 'ruta' => '/mis-proveedores', 'icono' => 'Handshake'],
        ['clave' => 'mis_clientes', 'nombre' => 'Mis clientes', 'ruta' => '/mis-clientes', 'icono' => 'Users'],
    ];

    /** [rol, módulo, sección, orden de sección, orden] */
    private const PERMISOS = [
        ['administrador', 'pagos_fabricante', 'Operación', 1, 26], ['gerencia', 'pagos_fabricante', 'Operación', 1, 26],
        ['finanzas', 'pagos_fabricante', 'Operación', 1, 26], ['compras', 'pagos_fabricante', 'Operación', 1, 26],
        ['administrador', 'almacen', 'Operación', 1, 42], ['gerencia', 'almacen', 'Operación', 1, 42],
        ['almacen', 'almacen', 'Operación', 1, 42], ['exportaciones', 'almacen', 'Operación', 1, 42],
        ['administrador', 'envios', 'Operación', 1, 44], ['gerencia', 'envios', 'Operación', 1, 44],
        ['almacen', 'envios', 'Operación', 1, 44], ['exportaciones', 'envios', 'Operación', 1, 44],
        ['comprador', 'estado_cuenta', 'Mis compras', 2, 35], ['comprador', 'mis_proveedores', 'Mis compras', 2, 40],
        ['fabricante', 'mis_clientes', 'Mi taller', 1, 52],
    ];

    public function up(): void
    {
        $ahora = now();
        foreach (self::UBICACIONES as $i => [$codigo, $despacho]) {
            DB::table('ubicaciones')->updateOrInsert(['codigo' => $codigo], ['es_despacho' => $despacho, 'activa' => true, 'orden' => $i + 1, 'created_at' => $ahora, 'updated_at' => $ahora]);
        }
        foreach (self::MODULOS as $m) {
            DB::table('modulos')->updateOrInsert(['clave' => $m['clave']], $m + ['activo' => true, 'created_at' => $ahora, 'updated_at' => $ahora]);
        }
        $roles = DB::table('roles')->pluck('id', 'clave');
        $modulos = DB::table('modulos')->pluck('id', 'clave');
        foreach (self::PERMISOS as [$rol, $modulo, $seccion, $ordenSeccion, $orden]) {
            DB::table('rol_modulo')->updateOrInsert(['rol_id' => $roles[$rol], 'modulo_id' => $modulos[$modulo]],
                ['seccion' => $seccion, 'orden_seccion' => $ordenSeccion, 'orden' => $orden, 'created_at' => $ahora, 'updated_at' => $ahora]);
        }
    }

    public function down(): void
    {
        $ids = DB::table('modulos')->whereIn('clave', array_column(self::MODULOS, 'clave'))->pluck('id');
        DB::table('rol_modulo')->whereIn('modulo_id', $ids)->delete();
        DB::table('modulos')->whereIn('id', $ids)->delete();
        // Las ubicaciones con movimientos no se borran (los movimientos las referencian).
        DB::table('ubicaciones')->whereIn('codigo', array_column(self::UBICACIONES, 0))
            ->whereNotIn('id', DB::table('almacen_movimientos')->select('ubicacion_id'))->delete();
    }
};
