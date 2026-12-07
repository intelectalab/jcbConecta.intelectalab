<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** E3 - Módulos del motor comercial y del chat, y permisos por rol. Repetible. */
return new class extends Migration
{
    private const MODULOS = [
        ['clave' => 'cotizaciones', 'nombre' => 'Cotizaciones', 'ruta' => '/cotizaciones', 'icono' => 'FileText'],
        ['clave' => 'mis_cotizaciones', 'nombre' => 'Mis cotizaciones', 'ruta' => '/mis-cotizaciones', 'icono' => 'FileText'],
        ['clave' => 'solicitudes', 'nombre' => 'Solicitudes de cotización', 'ruta' => '/solicitudes', 'icono' => 'FileText'],
        ['clave' => 'muestras', 'nombre' => 'Muestras', 'ruta' => '/muestras', 'icono' => 'PackageCheck'],
        ['clave' => 'chat', 'nombre' => 'Chat protegido', 'ruta' => '/chat', 'icono' => 'MessageSquare'],
        ['clave' => 'chat_revision', 'nombre' => 'Chat · revisión', 'ruta' => '/chat-revision', 'icono' => 'MessageSquareWarning'],
    ];

    /** [rol, módulo, sección, orden de sección, orden] */
    private const PERMISOS = [
        ['administrador', 'cotizaciones', 'Operación', 1, 20], ['gerencia', 'cotizaciones', 'Operación', 1, 20],
        ['comercial', 'cotizaciones', 'Operación', 1, 20], ['finanzas', 'cotizaciones', 'Operación', 1, 20],
        ['compras', 'cotizaciones', 'Operación', 1, 20], ['exportaciones', 'cotizaciones', 'Operación', 1, 20],
        ['administrador', 'muestras', 'Operación', 1, 30], ['gerencia', 'muestras', 'Operación', 1, 30], ['comercial', 'muestras', 'Operación', 1, 30],
        ['administrador', 'chat_revision', 'Operación', 1, 90], ['comercial', 'chat_revision', 'Operación', 1, 90],
        ['comprador', 'mis_cotizaciones', 'Mis compras', 2, 10], ['comprador', 'muestras', 'Mis compras', 2, 20], ['comprador', 'chat', 'Mis compras', 2, 50],
        ['fabricante', 'solicitudes', 'Mi taller', 1, 30], ['fabricante', 'muestras', 'Mi taller', 1, 40], ['fabricante', 'chat', 'Mi taller', 1, 60],
    ];

    public function up(): void
    {
        $ahora = now();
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
    }
};
