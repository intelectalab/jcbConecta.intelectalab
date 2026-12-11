<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * F2-4 Exportación (datos). Repetible.
 *  - Tramos por vía (P-56), solo si la lista de esa vía está vacía: después los cambia JCB en Configuración.
 *  - Módulos: «Consolidación y exportación» (JCB) y «Seguimiento de exportación» (comprador).
 */
return new class extends Migration
{
    private const TRAMOS = [
        'Aérea' => ['Preparación en Lima', 'Salida del aeropuerto de Lima', 'Tránsito por tercer país (Panamá)', 'Llegada a Venezuela'],
        'Marítima' => ['Preparación en Lima', 'Embarque en el Callao', 'Tránsito internacional', 'Arribo a La Guaira'],
        'Terrestre' => ['Preparación en Lima', 'Salida de Lima', 'Paso de frontera (Tumbes, Cúcuta)', 'Llegada a Venezuela'],
    ];

    private const MODULOS = [
        ['clave' => 'exportacion', 'nombre' => 'Consolidación y exportación', 'ruta' => '/exportacion', 'icono' => 'Ship'],
        ['clave' => 'seguimiento', 'nombre' => 'Seguimiento de exportación', 'ruta' => '/seguimiento-exportacion', 'icono' => 'MapPinned'],
    ];

    /** [rol, módulo, sección, orden de sección, orden, nivel] */
    private const PERMISOS = [
        ['administrador', 'exportacion', 'Operación', 1, 45, 'aprobar'], ['gerencia', 'exportacion', 'Operación', 1, 45, 'aprobar'],
        ['exportaciones', 'exportacion', 'Operación', 1, 45, 'editar'], ['almacen', 'exportacion', 'Operación', 1, 45, 'ver'],
        ['comprador', 'seguimiento', 'Mis compras', 2, 17, 'editar'],
    ];

    public function up(): void
    {
        $ahora = now();
        foreach (self::TRAMOS as $via => $tramos) {
            if (! DB::table('tramos_exportacion')->where('via', $via)->exists()) {
                foreach ($tramos as $i => $nombre) {
                    DB::table('tramos_exportacion')->insert(['via' => $via, 'nombre' => $nombre, 'activo' => true, 'orden' => $i + 1,
                        'created_at' => $ahora, 'updated_at' => $ahora]);
                }
            }
        }

        foreach (self::MODULOS as $m) {
            DB::table('modulos')->updateOrInsert(['clave' => $m['clave']], $m + ['activo' => true, 'created_at' => $ahora, 'updated_at' => $ahora]);
        }
        $roles = DB::table('roles')->pluck('id', 'clave');
        $modulos = DB::table('modulos')->pluck('id', 'clave');
        foreach (self::PERMISOS as [$rol, $modulo, $seccion, $ordenSeccion, $orden, $nivel]) {
            if (! isset($roles[$rol])) {
                continue;
            }
            $clave = ['rol_id' => $roles[$rol], 'modulo_id' => $modulos[$modulo]];
            if (! DB::table('rol_modulo')->where($clave)->exists()) {
                DB::table('rol_modulo')->insert($clave + ['seccion' => $seccion, 'orden_seccion' => $ordenSeccion, 'orden' => $orden,
                    'nivel' => $nivel, 'created_at' => $ahora, 'updated_at' => $ahora]);
            }
        }
        $this->olvidarMenus();
    }

    public function down(): void
    {
        $ids = DB::table('modulos')->whereIn('clave', array_column(self::MODULOS, 'clave'))->pluck('id');
        DB::table('rol_modulo')->whereIn('modulo_id', $ids)->delete();
        DB::table('modulos')->whereIn('id', $ids)->delete();
        DB::table('tramos_exportacion')->delete();
        $this->olvidarMenus();
    }

    private function olvidarMenus(): void
    {
        foreach (DB::table('roles')->pluck('id') as $id) {
            cache()->forget("rol:{$id}:modulos");
            cache()->forget("rol:{$id}:niveles");
        }
    }
};
