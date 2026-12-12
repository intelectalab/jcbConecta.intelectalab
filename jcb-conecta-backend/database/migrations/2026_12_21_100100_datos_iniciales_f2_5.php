<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * F2-5 Membresías y publicidad (datos). Repetible.
 *  - Espacios de publicidad (D-11), solo si faltan: después los cambia JCB en Publicidad.
 *  - Módulos «Publicidad» (JCB) y «Mi publicidad» (fabricante) con sus permisos.
 *  - Finanzas pasa a «Aprobar» en Membresías (D-10), una sola vez.
 *  - Las solicitudes de cambio de plan de la Fase 1 se copian a cobros (D-6); solicitudes_plan queda como respaldo.
 */
return new class extends Migration
{
    private const ESPACIOS = [
        ['ubicacion' => 'banner', 'nombre' => 'Banner del catálogo', 'descripcion' => 'Arriba del catálogo del comprador, rotativo.', 'cupos' => 3, 'precio_dia' => 10],
        ['ubicacion' => 'categoria', 'nombre' => 'Destacado por categoría', 'descripcion' => 'Primera marca al filtrar por una categoría.', 'cupos' => 1, 'precio_dia' => 8],
        ['ubicacion' => 'busqueda', 'nombre' => 'Primeros resultados de búsqueda', 'descripcion' => 'Tus productos primero cuando coinciden con lo que busca el comprador.', 'cupos' => 5, 'precio_dia' => 5],
    ];

    private const MODULOS = [
        ['clave' => 'publicidad', 'nombre' => 'Publicidad', 'ruta' => '/publicidad', 'icono' => 'Megaphone'],
        ['clave' => 'mi_publicidad', 'nombre' => 'Mi publicidad', 'ruta' => '/mi-publicidad', 'icono' => 'Megaphone'],
    ];

    /** [rol, módulo, sección, orden de sección, orden, nivel] */
    private const PERMISOS = [
        ['administrador', 'publicidad', 'Plataforma', 2, 35, 'aprobar'], ['gerencia', 'publicidad', 'Plataforma', 2, 35, 'aprobar'],
        ['comercial', 'publicidad', 'Plataforma', 2, 35, 'editar'], ['finanzas', 'publicidad', 'Plataforma', 2, 35, 'ver'],
        ['fabricante', 'mi_publicidad', 'Cuenta', 2, 22, 'editar'],
    ];

    public function up(): void
    {
        $ahora = now();
        foreach (self::ESPACIOS as $e) {
            if (! DB::table('espacios_publicidad')->where('ubicacion', $e['ubicacion'])->exists()) {
                DB::table('espacios_publicidad')->insert($e + ['activo' => true, 'created_at' => $ahora, 'updated_at' => $ahora]);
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

        // Finanzas aprueba los cobros de membresía (flujo 3.1). Solo la primera vez: después lo cambia JCB en Equipo y permisos.
        if (! DB::table('secuencias')->where('clave', 'F2-5-niveles')->exists()) {
            if (isset($roles['finanzas'], $modulos['membresias'])) {
                DB::table('rol_modulo')->where(['rol_id' => $roles['finanzas'], 'modulo_id' => $modulos['membresias']])->update(['nivel' => 'aprobar']);
            }
            DB::table('secuencias')->insert(['clave' => 'F2-5-niveles', 'ultimo' => 1, 'created_at' => $ahora, 'updated_at' => $ahora]);
        }

        $this->copiarSolicitudes($ahora);
        $this->olvidarMenus();
    }

    /** Cada solicitud de la Fase 1 pasa a ser un cobro de un mes, sin voucher (D-6). */
    private function copiarSolicitudes($ahora): void
    {
        $estados = ['Pendiente' => 'Pendiente', 'Aplicada' => 'Aprobado', 'Rechazada' => 'Rechazado'];
        $copiadas = DB::table('cobros')->whereNotNull('solicitud_plan_id')->pluck('solicitud_plan_id')->all();
        $solicitudes = DB::table('solicitudes_plan')->whereNotIn('id', $copiadas)->orderBy('id')->get();
        foreach ($solicitudes as $s) {
            $plan = DB::table('planes')->find($s->plan_id);
            $tasa = (float) DB::table('configuracion')->where('clave', 'impuesto_tasa')->value('valor');
            $precio = $plan->precio_incluye_impuesto ? round($plan->precio_mensual / (1 + $tasa / 100), 2) : round((float) $plan->precio_mensual, 2);
            DB::table('secuencias')->insertOrIgnore(['clave' => 'CB', 'ultimo' => 0, 'created_at' => $ahora, 'updated_at' => $ahora]);
            $n = DB::table('secuencias')->where('clave', 'CB')->value('ultimo') + 1;
            DB::table('secuencias')->where('clave', 'CB')->update(['ultimo' => $n, 'updated_at' => $ahora]);
            DB::table('cobros')->insert([
                'codigo' => 'CB-'.str_pad((string) $n, 4, '0', STR_PAD_LEFT),
                'empresa_type' => $s->empresa_type, 'empresa_id' => $s->empresa_id, 'concepto' => 'membresia',
                'plan_id' => $s->plan_id, 'plan_actual_id' => $s->plan_actual_id, 'meses' => 1,
                'precio' => $precio, 'descuento' => 0, 'monto' => $precio, 'moneda' => 'USD', 'monto_moneda' => $precio,
                'medio' => 'transferencia', 'estado' => $estados[$s->estado], 'referencia' => $s->referencia_pago,
                'fecha_pago' => $s->resuelto_at ? substr((string) $s->resuelto_at, 0, 10) : null, 'nota' => $s->nota,
                'solicitado_por' => $s->solicitado_por, 'resuelto_por' => $s->resuelto_por, 'resuelto_at' => $s->resuelto_at,
                'solicitud_plan_id' => $s->id, 'created_at' => $s->created_at, 'updated_at' => $s->updated_at,
            ]);
        }
    }

    public function down(): void
    {
        DB::table('cobros')->whereNotNull('solicitud_plan_id')->delete();
        $ids = DB::table('modulos')->whereIn('clave', array_column(self::MODULOS, 'clave'))->pluck('id');
        DB::table('rol_modulo')->whereIn('modulo_id', $ids)->delete();
        DB::table('modulos')->whereIn('id', $ids)->delete();
        DB::table('espacios_publicidad')->delete();
        DB::table('secuencias')->where('clave', 'F2-5-niveles')->delete();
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
