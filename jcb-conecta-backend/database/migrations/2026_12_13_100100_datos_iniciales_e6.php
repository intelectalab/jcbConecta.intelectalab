<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** E6 - Parámetros y premios de referidos, módulos de paneles, red y soporte, y permisos por rol. Repetible. */
return new class extends Migration
{
    private const CONFIGURACION = [
        ['clave' => 'ref_puntos_comprador', 'valor' => '100', 'tipo' => 'entero', 'grupo' => 'Puntos por referido calificado', 'pantalla' => 'referidos', 'etiqueta' => 'Comprador', 'descripcion' => null, 'minimo' => 0, 'maximo' => 100000, 'orden' => 70],
        ['clave' => 'ref_puntos_fabricante', 'valor' => '150', 'tipo' => 'entero', 'grupo' => 'Puntos por referido calificado', 'pantalla' => 'referidos', 'etiqueta' => 'Fabricante', 'descripcion' => null, 'minimo' => 0, 'maximo' => 100000, 'orden' => 71],
        ['clave' => 'ref_vencimiento_meses', 'valor' => '12', 'tipo' => 'entero', 'grupo' => 'Puntos por referido calificado', 'pantalla' => 'referidos', 'etiqueta' => 'Vencimiento de puntos (meses)', 'descripcion' => 'Los puntos de un referido calificado vencen pasado este plazo.', 'minimo' => 1, 'maximo' => 120, 'orden' => 72],
    ];

    /** Catálogo de premios del prototipo. */
    private const PREMIOS = [
        ['nombre' => '1 mes del plan superior', 'puntos' => 300, 'tipo' => 'upgrade', 'meses' => 1, 'dias' => null, 'para' => 'CF', 'orden' => 1],
        ['nombre' => '3 meses del plan superior', 'puntos' => 800, 'tipo' => 'upgrade', 'meses' => 3, 'dias' => null, 'para' => 'CF', 'orden' => 2],
        ['nombre' => '12 meses del plan superior', 'puntos' => 1500, 'tipo' => 'upgrade', 'meses' => 12, 'dias' => null, 'para' => 'CF', 'orden' => 3],
        ['nombre' => 'Aviso prioritario de fabricantes nuevos (30 días)', 'puntos' => 200, 'tipo' => 'beneficio', 'meses' => null, 'dias' => 30, 'para' => 'C', 'orden' => 4],
        ['nombre' => 'Destacado en recomendaciones (15 días)', 'puntos' => 400, 'tipo' => 'beneficio', 'meses' => null, 'dias' => 15, 'para' => 'F', 'orden' => 5],
    ];

    private const MODULOS = [
        ['clave' => 'panel', 'nombre' => 'Centro de control', 'ruta' => '/centro-control', 'icono' => 'LayoutDashboard'],
        ['clave' => 'inicio', 'nombre' => 'Inicio', 'ruta' => '/inicio', 'icono' => 'Home'],
        ['clave' => 'reportes', 'nombre' => 'Reportes', 'ruta' => '/reportes', 'icono' => 'BarChart3'],
        ['clave' => 'referidos', 'nombre' => 'Programa de referidos', 'ruta' => '/referidos', 'icono' => 'Gift'],
        ['clave' => 'recomienda', 'nombre' => 'Recomienda y gana', 'ruta' => '/recomienda-y-gana', 'icono' => 'Gift'],
        ['clave' => 'comunicados', 'nombre' => 'Comunicados', 'ruta' => '/comunicados', 'icono' => 'Megaphone'],
        ['clave' => 'ayuda', 'nombre' => 'Ayuda y soporte', 'ruta' => '/ayuda', 'icono' => 'LifeBuoy'],
    ];

    /** [rol, módulo, sección, orden de sección, orden, título si difiere] */
    private const PERMISOS = [
        ['administrador', 'panel', 'Operación', 1, 5], ['gerencia', 'panel', 'Operación', 1, 5], ['comercial', 'panel', 'Operación', 1, 5],
        ['finanzas', 'panel', 'Operación', 1, 5], ['compras', 'panel', 'Operación', 1, 5], ['almacen', 'panel', 'Operación', 1, 5],
        ['exportaciones', 'panel', 'Operación', 1, 5],
        ['administrador', 'referidos', 'Plataforma', 2, 60], ['gerencia', 'referidos', 'Plataforma', 2, 60], ['comercial', 'referidos', 'Plataforma', 2, 60],
        ['administrador', 'reportes', 'Control', 3, 15], ['gerencia', 'reportes', 'Control', 3, 15], ['finanzas', 'reportes', 'Control', 3, 15], ['comercial', 'reportes', 'Control', 3, 15],
        ['administrador', 'comunicados', 'Control', 3, 70], ['gerencia', 'comunicados', 'Control', 3, 70], ['comercial', 'comunicados', 'Control', 3, 70],
        ['administrador', 'ayuda', 'Control', 3, 75, 'Soporte (tickets)'], ['gerencia', 'ayuda', 'Control', 3, 75, 'Soporte (tickets)'], ['comercial', 'ayuda', 'Control', 3, 75, 'Soporte (tickets)'],
        ['comprador', 'inicio', 'Mi cuenta', 1, 5], ['fabricante', 'inicio', 'Mi taller', 1, 5],
        ['comprador', 'recomienda', 'Cuenta', 3, 5], ['fabricante', 'recomienda', 'Cuenta', 2, 5],
        ['comprador', 'ayuda', 'Cuenta', 3, 95], ['fabricante', 'ayuda', 'Cuenta', 2, 95],
    ];

    public function up(): void
    {
        $ahora = now();
        foreach (self::CONFIGURACION as $p) {
            $datos = $p + ['updated_at' => $ahora];
            if (DB::table('configuracion')->where('clave', $p['clave'])->exists()) {
                unset($datos['valor']);
                DB::table('configuracion')->where('clave', $p['clave'])->update($datos);
            } else {
                DB::table('configuracion')->insert($datos + ['created_at' => $ahora]);
            }
        }
        foreach (self::PREMIOS as $p) {
            if (! DB::table('premios')->where('nombre', $p['nombre'])->exists()) {
                DB::table('premios')->insert($p + ['activo' => true, 'created_at' => $ahora, 'updated_at' => $ahora]);
            }
        }
        foreach (self::MODULOS as $m) {
            DB::table('modulos')->updateOrInsert(['clave' => $m['clave']], $m + ['activo' => true, 'created_at' => $ahora, 'updated_at' => $ahora]);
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
        // Los premios ya canjeados no se borran (los canjes los referencian).
        DB::table('premios')->whereIn('nombre', array_column(self::PREMIOS, 'nombre'))
            ->whereNotIn('id', DB::table('canjes')->select('premio_id'))->delete();
        DB::table('configuracion')->whereIn('clave', array_column(self::CONFIGURACION, 'clave'))->delete();
    }
};
