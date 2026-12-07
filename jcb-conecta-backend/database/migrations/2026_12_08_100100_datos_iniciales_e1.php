<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * E1 - Catálogos: planes (con los límites del prototipo), tipos de documento, criterios de evaluación,
 * módulos de la entrega y permisos por rol. Repetible: inserta o actualiza por clave.
 * En planes se conservan precio y límites si el administrador ya los cambió.
 */
return new class extends Migration
{
    private const PLANES = [
        ['tipo' => 'comprador', 'nombre' => 'Starter', 'precio_mensual' => 0, 'limite_cotizaciones_mes' => 5, 'recomendaciones' => 'Básicas', 'descripcion' => 'Hasta 5 cotizaciones al mes', 'orden' => 1],
        ['tipo' => 'comprador', 'nombre' => 'Business', 'precio_mensual' => 49, 'limite_cotizaciones_mes' => 20, 'recomendaciones' => 'Ampliadas', 'descripcion' => 'Hasta 20 cotizaciones al mes', 'orden' => 2],
        ['tipo' => 'comprador', 'nombre' => 'Premium', 'precio_mensual' => 129, 'limite_cotizaciones_mes' => null, 'recomendaciones' => 'Prioritarias', 'descripcion' => 'Cotizaciones ilimitadas y atención prioritaria', 'orden' => 3],
        ['tipo' => 'fabricante', 'nombre' => 'Básico', 'precio_mensual' => 0, 'limite_productos' => 10, 'video_max_segundos' => 60, 'nivel_recomendacion' => 1, 'capacidad_mensual' => 1500, 'descripcion' => '10 productos · video hasta 1 min', 'orden' => 1],
        ['tipo' => 'fabricante', 'nombre' => 'Pro', 'precio_mensual' => 39, 'limite_productos' => 50, 'video_max_segundos' => 180, 'nivel_recomendacion' => 2, 'capacidad_mensual' => 5000, 'descripcion' => '50 productos · video hasta 3 min', 'orden' => 2],
        ['tipo' => 'fabricante', 'nombre' => 'Premium', 'precio_mensual' => 89, 'limite_productos' => 200, 'video_max_segundos' => 180, 'nivel_recomendacion' => 3, 'capacidad_mensual' => 12000, 'descripcion' => '200 productos · video hasta 3 min · máxima recomendación', 'orden' => 3],
    ];

    private const TIPOS_DOCUMENTO = [
        ['clave' => 'ficha_ruc', 'aplica_a' => 'fabricante', 'nombre' => 'Ficha RUC vigente (SUNAT)', 'obligatorio_registro' => true, 'orden' => 1],
        ['clave' => 'documento_representante', 'aplica_a' => 'fabricante', 'nombre' => 'Documento del representante', 'obligatorio_registro' => true, 'orden' => 2],
        ['clave' => 'fotos_taller', 'aplica_a' => 'fabricante', 'nombre' => 'Fotos del taller y maquinaria', 'obligatorio_registro' => false, 'orden' => 3],
        ['clave' => 'muestras_producto', 'aplica_a' => 'fabricante', 'nombre' => 'Muestras de producto', 'obligatorio_registro' => false, 'orden' => 4],
        ['clave' => 'referencias_fabricante', 'aplica_a' => 'fabricante', 'nombre' => 'Referencias comerciales', 'obligatorio_registro' => false, 'orden' => 5],
        ['clave' => 'declaracion_cumplimiento', 'aplica_a' => 'fabricante', 'nombre' => 'Declaración de cumplimiento', 'obligatorio_registro' => false, 'orden' => 6],
        ['clave' => 'registro_mercantil', 'aplica_a' => 'comprador', 'nombre' => 'Registro mercantil / RIF', 'obligatorio_registro' => true, 'orden' => 1],
        ['clave' => 'cedula_representante', 'aplica_a' => 'comprador', 'nombre' => 'Cédula del representante', 'obligatorio_registro' => true, 'orden' => 2],
        ['clave' => 'referencias_comprador', 'aplica_a' => 'comprador', 'nombre' => 'Referencias comerciales', 'obligatorio_registro' => false, 'orden' => 3],
    ];

    private const CRITERIOS = [
        ['clave' => 'capacidad', 'nombre' => 'Capacidad productiva', 'orden' => 1],
        ['clave' => 'calidad', 'nombre' => 'Calidad de acabados', 'orden' => 2],
        ['clave' => 'cumplimiento', 'nombre' => 'Cumplimiento legal y laboral', 'orden' => 3],
        ['clave' => 'referencias', 'nombre' => 'Referencias del mercado', 'orden' => 4],
    ];

    private const MODULOS = [
        ['clave' => 'fabricantes', 'nombre' => 'Fabricantes', 'ruta' => '/fabricantes', 'icono' => 'Factory'],
        ['clave' => 'evaluacion', 'nombre' => 'Evaluación de fabricantes', 'ruta' => '/evaluacion-fabricantes', 'icono' => 'ClipboardCheck'],
        ['clave' => 'compradores', 'nombre' => 'Compradores', 'ruta' => '/compradores', 'icono' => 'Users'],
        ['clave' => 'membresias', 'nombre' => 'Membresías', 'ruta' => '/membresias', 'icono' => 'Crown'],
        ['clave' => 'membresia', 'nombre' => 'Mi membresía', 'ruta' => '/mi-membresia', 'icono' => 'Crown'],
        ['clave' => 'perfil_fabricante', 'nombre' => 'Perfil del fabricante', 'ruta' => '/perfil-fabricante', 'icono' => 'Factory'],
        ['clave' => 'verificacion', 'nombre' => 'Mi verificación', 'ruta' => '/mi-verificacion', 'icono' => 'BadgeCheck'],
    ];

    /** [rol, módulo, sección, orden de sección, orden] */
    private const PERMISOS = [
        ['administrador', 'fabricantes', 'Plataforma', 2, 10], ['administrador', 'evaluacion', 'Plataforma', 2, 15],
        ['administrador', 'compradores', 'Plataforma', 2, 20], ['administrador', 'membresias', 'Plataforma', 2, 30],
        ['gerencia', 'fabricantes', 'Plataforma', 2, 10], ['gerencia', 'evaluacion', 'Plataforma', 2, 15],
        ['gerencia', 'compradores', 'Plataforma', 2, 20], ['gerencia', 'membresias', 'Plataforma', 2, 30],
        ['comercial', 'fabricantes', 'Plataforma', 2, 10], ['comercial', 'evaluacion', 'Plataforma', 2, 15],
        ['comercial', 'compradores', 'Plataforma', 2, 20],
        ['compras', 'fabricantes', 'Plataforma', 2, 10], ['compras', 'evaluacion', 'Plataforma', 2, 15],
        ['compras', 'compradores', 'Plataforma', 2, 20],
        ['finanzas', 'membresias', 'Plataforma', 2, 30],
        ['comprador', 'membresia', 'Cuenta', 3, 20],
        ['fabricante', 'membresia', 'Cuenta', 2, 20], ['fabricante', 'perfil_fabricante', 'Cuenta', 2, 30],
        ['fabricante', 'verificacion', 'Cuenta', 2, 40],
    ];

    public function up(): void
    {
        $ahora = now();

        foreach (self::PLANES as $plan) {
            $plan += ['limite_cotizaciones_mes' => null, 'limite_productos' => null, 'video_max_segundos' => null,
                'nivel_recomendacion' => null, 'recomendaciones' => null, 'capacidad_mensual' => null];
            $clave = ['tipo' => $plan['tipo'], 'nombre' => $plan['nombre']];
            if (DB::table('planes')->where($clave)->exists()) {
                DB::table('planes')->where($clave)->update(['descripcion' => $plan['descripcion'], 'orden' => $plan['orden'], 'updated_at' => $ahora]);
            } else {
                DB::table('planes')->insert($plan + ['moneda' => 'USD', 'precio_incluye_impuesto' => false, 'created_at' => $ahora, 'updated_at' => $ahora]);
            }
        }
        foreach (self::TIPOS_DOCUMENTO as $t) {
            DB::table('tipos_documento')->updateOrInsert(['clave' => $t['clave']], $t + ['created_at' => $ahora, 'updated_at' => $ahora]);
        }
        foreach (self::CRITERIOS as $c) {
            DB::table('evaluacion_criterios')->updateOrInsert(['clave' => $c['clave']], $c + ['created_at' => $ahora, 'updated_at' => $ahora]);
        }
        foreach (self::MODULOS as $m) {
            DB::table('modulos')->updateOrInsert(['clave' => $m['clave']], $m + ['activo' => true, 'created_at' => $ahora, 'updated_at' => $ahora]);
        }
        $roles = DB::table('roles')->pluck('id', 'clave');
        $modulos = DB::table('modulos')->pluck('id', 'clave');
        foreach (self::PERMISOS as [$rol, $modulo, $seccion, $ordenSeccion, $orden]) {
            DB::table('rol_modulo')->updateOrInsert(
                ['rol_id' => $roles[$rol], 'modulo_id' => $modulos[$modulo]],
                ['seccion' => $seccion, 'orden_seccion' => $ordenSeccion, 'orden' => $orden, 'created_at' => $ahora, 'updated_at' => $ahora]
            );
        }
    }

    public function down(): void
    {
        $ids = DB::table('modulos')->whereIn('clave', array_column(self::MODULOS, 'clave'))->pluck('id');
        DB::table('rol_modulo')->whereIn('modulo_id', $ids)->delete();
        DB::table('modulos')->whereIn('id', $ids)->delete();
        DB::table('evaluacion_criterios')->whereIn('clave', array_column(self::CRITERIOS, 'clave'))->delete();
        DB::table('tipos_documento')->whereIn('clave', array_column(self::TIPOS_DOCUMENTO, 'clave'))->delete();
        DB::table('planes')->delete();
    }
};
