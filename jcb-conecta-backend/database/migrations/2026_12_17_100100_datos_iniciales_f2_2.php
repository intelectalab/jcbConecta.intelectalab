<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * F2-2 Pagos al fabricante y trading (datos). Repetible.
 *  - Módulos nuevos: «Compras y trading» (JCB, modalidad B) y «Mis pagos y saldos» (fabricante).
 *  - 3.2: Finanzas aprueba los pagos al fabricante, así que recibe el nivel «Aprobar» en Pagos (solo la primera vez;
 *    después lo cambia JCB en Equipo y permisos). Compras solicita con «Editar».
 */
return new class extends Migration
{
    private const MODULOS = [
        ['clave' => 'trading', 'nombre' => 'Compras y trading', 'ruta' => '/trading', 'icono' => 'ArrowRightLeft'],
        ['clave' => 'mis_pagos', 'nombre' => 'Mis pagos y saldos', 'ruta' => '/mis-pagos', 'icono' => 'Wallet'],
    ];

    /** [rol, módulo, sección, orden de sección, orden, nivel] */
    private const PERMISOS = [
        ['administrador', 'trading', 'Operación', 1, 27, 'aprobar'], ['gerencia', 'trading', 'Operación', 1, 27, 'aprobar'],
        ['compras', 'trading', 'Operación', 1, 27, 'editar'], ['finanzas', 'trading', 'Operación', 1, 27, 'editar'],
        ['almacen', 'trading', 'Operación', 1, 27, 'ver'], ['exportaciones', 'trading', 'Operación', 1, 27, 'editar'],
        ['fabricante', 'mis_pagos', 'Mi taller', 1, 53, 'editar'],
    ];

    public function up(): void
    {
        $ahora = now();
        $roles = DB::table('roles')->pluck('id', 'clave');

        foreach (self::MODULOS as $m) {
            DB::table('modulos')->updateOrInsert(['clave' => $m['clave']], $m + ['activo' => true, 'created_at' => $ahora, 'updated_at' => $ahora]);
        }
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

        if (! DB::table('secuencias')->where('clave', 'F2-2-niveles')->exists()) {
            DB::table('rol_modulo')->where('rol_id', $roles['finanzas'] ?? 0)->where('modulo_id', $modulos['pagos_fabricante'] ?? 0)
                ->update(['nivel' => 'aprobar', 'updated_at' => $ahora]);
            DB::table('secuencias')->insert(['clave' => 'F2-2-niveles', 'ultimo' => 1, 'created_at' => $ahora, 'updated_at' => $ahora]);
        }

        $this->olvidarPermisos();
    }

    public function down(): void
    {
        $ids = DB::table('modulos')->whereIn('clave', array_column(self::MODULOS, 'clave'))->pluck('id');
        DB::table('rol_modulo')->whereIn('modulo_id', $ids)->delete();
        DB::table('modulos')->whereIn('id', $ids)->delete();
        DB::table('secuencias')->where('clave', 'F2-2-niveles')->delete();
        $this->olvidarPermisos();
    }

    private function olvidarPermisos(): void
    {
        foreach (DB::table('roles')->pluck('id') as $id) {
            cache()->forget("rol:{$id}:modulos");
            cache()->forget("rol:{$id}:niveles");
        }
    }
};
