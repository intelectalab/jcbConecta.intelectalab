<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * E0 - Datos de catálogo: roles, módulos de la entrega E0, permisos por rol y parámetros de configuración.
 * No son datos de ejemplo: son el catálogo con el que funciona el sistema.
 * Repetible: usa updateOrInsert por clave.
 */
return new class extends Migration
{
    private const ROLES = [
        ['clave' => 'administrador', 'nombre' => 'Administrador', 'tipo' => 'interno', 'orden' => 1, 'descripcion' => 'Acceso total a la plataforma'],
        ['clave' => 'gerencia', 'nombre' => 'Gerencia', 'tipo' => 'interno', 'orden' => 2, 'descripcion' => 'Supervisión de la operación'],
        ['clave' => 'comercial', 'nombre' => 'Comercial', 'tipo' => 'interno', 'orden' => 3, 'descripcion' => 'Cotizaciones, catálogo, chat y cuentas'],
        ['clave' => 'finanzas', 'nombre' => 'Finanzas', 'tipo' => 'interno', 'orden' => 4, 'descripcion' => 'Anticipos y pagos'],
        ['clave' => 'compras', 'nombre' => 'Compras', 'tipo' => 'interno', 'orden' => 5, 'descripcion' => 'Órdenes y fabricantes'],
        ['clave' => 'almacen', 'nombre' => 'Almacén', 'tipo' => 'interno', 'orden' => 6, 'descripcion' => 'Recepción y almacén'],
        ['clave' => 'exportaciones', 'nombre' => 'Exportaciones', 'tipo' => 'interno', 'orden' => 7, 'descripcion' => 'Embalaje, envío y logística'],
        ['clave' => 'comprador', 'nombre' => 'Comprador', 'tipo' => 'comprador', 'orden' => 8, 'descripcion' => 'Empresa compradora'],
        ['clave' => 'fabricante', 'nombre' => 'Fabricante', 'tipo' => 'fabricante', 'orden' => 9, 'descripcion' => 'Fabricante de Gamarra'],
    ];

    private const MODULOS = [
        ['clave' => 'equipo', 'nombre' => 'Equipo y permisos', 'ruta' => '/equipo', 'icono' => 'UsersRound'],
        ['clave' => 'bitacora', 'nombre' => 'Bitácora de auditoría', 'ruta' => '/bitacora', 'icono' => 'ScrollText'],
        ['clave' => 'configuracion', 'nombre' => 'Configuración', 'ruta' => '/configuracion', 'icono' => 'Settings'],
        ['clave' => 'papelera', 'nombre' => 'Papelera', 'ruta' => '/papelera', 'icono' => 'Trash2'],
        ['clave' => 'cuenta', 'nombre' => 'Mi cuenta y seguridad', 'ruta' => '/cuenta', 'icono' => 'UserCog'],
    ];

    /** [rol, módulo, sección, orden de sección, orden] */
    private const PERMISOS = [
        ['administrador', 'bitacora', 'Control', 3, 10],
        ['administrador', 'equipo', 'Control', 3, 20],
        ['administrador', 'configuracion', 'Control', 3, 40],
        ['administrador', 'papelera', 'Control', 3, 50],
        ['administrador', 'cuenta', 'Control', 3, 90],
        ['gerencia', 'bitacora', 'Control', 3, 10],
        ['gerencia', 'cuenta', 'Control', 3, 90],
        ['comercial', 'cuenta', 'Control', 3, 90],
        ['finanzas', 'bitacora', 'Control', 3, 10],
        ['finanzas', 'cuenta', 'Control', 3, 90],
        ['compras', 'cuenta', 'Control', 3, 90],
        ['almacen', 'cuenta', 'Control', 3, 90],
        ['exportaciones', 'bitacora', 'Control', 3, 10],
        ['exportaciones', 'cuenta', 'Control', 3, 90],
        ['comprador', 'cuenta', 'Cuenta', 3, 90],
        ['fabricante', 'cuenta', 'Cuenta', 2, 90],
    ];

    /** Parámetros con su valor inicial (tomados de las reglas del prototipo y del análisis aprobado). */
    private const CONFIGURACION = [
        ['clave' => 'comision_a', 'valor' => '6', 'tipo' => 'decimal', 'grupo' => 'Modelo comercial', 'etiqueta' => 'Comisión modalidad A · Intermediación (%)', 'descripcion' => 'Se congela en cada orden al aceptar la cotización.', 'minimo' => 0, 'maximo' => 100, 'orden' => 1],
        ['clave' => 'margen_b', 'valor' => '12', 'tipo' => 'decimal', 'grupo' => 'Modelo comercial', 'etiqueta' => 'Margen modalidad B · Trading (%)', 'descripcion' => 'Se congela en cada orden al aceptar la cotización.', 'minimo' => 0, 'maximo' => 100, 'orden' => 2],
        ['clave' => 'impuesto_tasa', 'valor' => '18', 'tipo' => 'decimal', 'grupo' => 'Modelo comercial', 'etiqueta' => 'Tasa de impuesto (%)', 'descripcion' => 'Los montos se muestran sin impuesto y el impuesto en una línea aparte.', 'minimo' => 0, 'maximo' => 100, 'orden' => 3],
        ['clave' => 'filtro_chat', 'valor' => '1', 'tipo' => 'booleano', 'grupo' => 'Chat protegido', 'etiqueta' => 'Filtrar datos de contacto', 'descripcion' => 'Retiene mensajes con teléfonos, correos, redes o enlaces y los envía a revisión.', 'minimo' => null, 'maximo' => null, 'orden' => 10],
        ['clave' => 'costeo_kg_prenda', 'valor' => '0.28', 'tipo' => 'decimal', 'grupo' => 'Costeo referencial', 'etiqueta' => 'Peso estimado por prenda (kg)', 'descripcion' => null, 'minimo' => 0, 'maximo' => 100, 'orden' => 20],
        ['clave' => 'costeo_flete_kg', 'valor' => '4.2', 'tipo' => 'decimal', 'grupo' => 'Costeo referencial', 'etiqueta' => 'Flete Lima - Venezuela (US$ por kg)', 'descripcion' => null, 'minimo' => 0, 'maximo' => 1000, 'orden' => 21],
        ['clave' => 'costeo_seguro_pct', 'valor' => '0.5', 'tipo' => 'decimal', 'grupo' => 'Costeo referencial', 'etiqueta' => 'Seguro de carga (%)', 'descripcion' => null, 'minimo' => 0, 'maximo' => 100, 'orden' => 22],
        ['clave' => 'costeo_unidades_bulto', 'valor' => '60', 'tipo' => 'entero', 'grupo' => 'Costeo referencial', 'etiqueta' => 'Unidades por bulto', 'descripcion' => 'Se usa para estimar bultos en el packing list.', 'minimo' => 1, 'maximo' => 10000, 'orden' => 23],
    ];

    public function up(): void
    {
        $ahora = now();

        foreach (self::ROLES as $rol) {
            DB::table('roles')->updateOrInsert(['clave' => $rol['clave']], $rol + ['created_at' => $ahora, 'updated_at' => $ahora]);
        }
        foreach (self::MODULOS as $modulo) {
            DB::table('modulos')->updateOrInsert(['clave' => $modulo['clave']], $modulo + ['activo' => true, 'created_at' => $ahora, 'updated_at' => $ahora]);
        }

        $roles = DB::table('roles')->pluck('id', 'clave');
        $modulos = DB::table('modulos')->pluck('id', 'clave');
        foreach (self::PERMISOS as [$rol, $modulo, $seccion, $ordenSeccion, $orden]) {
            DB::table('rol_modulo')->updateOrInsert(
                ['rol_id' => $roles[$rol], 'modulo_id' => $modulos[$modulo]],
                ['seccion' => $seccion, 'orden_seccion' => $ordenSeccion, 'orden' => $orden, 'created_at' => $ahora, 'updated_at' => $ahora]
            );
        }

        foreach (self::CONFIGURACION as $parametro) {
            // Si el parámetro ya existe se conserva el valor que haya fijado el administrador.
            $existe = DB::table('configuracion')->where('clave', $parametro['clave'])->exists();
            $datos = $parametro + ['updated_at' => $ahora];
            if ($existe) {
                unset($datos['valor']);
                DB::table('configuracion')->where('clave', $parametro['clave'])->update($datos);
            } else {
                DB::table('configuracion')->insert($datos + ['created_at' => $ahora]);
            }
        }
    }

    public function down(): void
    {
        DB::table('configuracion')->whereIn('clave', array_column(self::CONFIGURACION, 'clave'))->delete();
        DB::table('rol_modulo')->whereIn('modulo_id', DB::table('modulos')->whereIn('clave', array_column(self::MODULOS, 'clave'))->pluck('id'))->delete();
        DB::table('modulos')->whereIn('clave', array_column(self::MODULOS, 'clave'))->delete();
        DB::table('roles')->whereIn('clave', array_column(self::ROLES, 'clave'))->delete();
    }
};
