<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * E2 - Catálogos: categorías del prototipo, parámetros de recomendación y de escalas de precio,
 * módulos del catálogo y permisos por rol. Repetible.
 */
return new class extends Migration
{
    private const CATEGORIAS = ['Polos', 'Blusas', 'Vestidos', 'Infantil', 'Sweaters', 'Jeans', 'Playa', 'Uniformes', 'Accesorios'];

    private const CONFIGURACION = [
        ['clave' => 'peso_categoria', 'valor' => '40', 'tipo' => 'entero', 'grupo' => 'Pesos del algoritmo', 'pantalla' => 'recomendaciones', 'etiqueta' => 'Afinidad con compras previas del comprador', 'descripcion' => null, 'minimo' => 0, 'maximo' => 100, 'orden' => 30],
        ['clave' => 'peso_plan', 'valor' => '30', 'tipo' => 'entero', 'grupo' => 'Pesos del algoritmo', 'pantalla' => 'recomendaciones', 'etiqueta' => 'Nivel de recomendación del plan del fabricante', 'descripcion' => null, 'minimo' => 0, 'maximo' => 100, 'orden' => 31],
        ['clave' => 'peso_calificacion', 'valor' => '20', 'tipo' => 'entero', 'grupo' => 'Pesos del algoritmo', 'pantalla' => 'recomendaciones', 'etiqueta' => 'Calificación del fabricante', 'descripcion' => null, 'minimo' => 0, 'maximo' => 100, 'orden' => 32],
        ['clave' => 'peso_reciente', 'valor' => '10', 'tipo' => 'entero', 'grupo' => 'Pesos del algoritmo', 'pantalla' => 'recomendaciones', 'etiqueta' => 'Novedad (productos aún no cotizados)', 'descripcion' => null, 'minimo' => 0, 'maximo' => 100, 'orden' => 33],
        ['clave' => 'escala2_desde', 'valor' => '3', 'tipo' => 'entero', 'grupo' => 'Precios por volumen', 'pantalla' => 'configuracion', 'etiqueta' => 'Segunda escala desde (veces el pedido mínimo)', 'descripcion' => 'Escalas referenciales de la ficha; el fabricante confirma en su cotización.', 'minimo' => 2, 'maximo' => 100, 'orden' => 40],
        ['clave' => 'escala2_descuento', 'valor' => '4', 'tipo' => 'decimal', 'grupo' => 'Precios por volumen', 'pantalla' => 'configuracion', 'etiqueta' => 'Descuento de la segunda escala (%)', 'descripcion' => null, 'minimo' => 0, 'maximo' => 90, 'orden' => 41],
        ['clave' => 'escala3_desde', 'valor' => '8', 'tipo' => 'entero', 'grupo' => 'Precios por volumen', 'pantalla' => 'configuracion', 'etiqueta' => 'Tercera escala desde (veces el pedido mínimo)', 'descripcion' => null, 'minimo' => 3, 'maximo' => 1000, 'orden' => 42],
        ['clave' => 'escala3_descuento', 'valor' => '8', 'tipo' => 'decimal', 'grupo' => 'Precios por volumen', 'pantalla' => 'configuracion', 'etiqueta' => 'Descuento de la tercera escala (%)', 'descripcion' => null, 'minimo' => 0, 'maximo' => 90, 'orden' => 43],
    ];

    private const MODULOS = [
        ['clave' => 'catalogo_moderacion', 'nombre' => 'Catálogo y videos', 'ruta' => '/catalogo-videos', 'icono' => 'Boxes'],
        ['clave' => 'recomendaciones', 'nombre' => 'Recomendaciones', 'ruta' => '/recomendaciones', 'icono' => 'Star'],
        ['clave' => 'mis_productos', 'nombre' => 'Mis productos', 'ruta' => '/mis-productos', 'icono' => 'Package'],
        ['clave' => 'catalogo', 'nombre' => 'Catálogo', 'ruta' => '/catalogo', 'icono' => 'Package'],
        ['clave' => 'recomendados', 'nombre' => 'Recomendados para mí', 'ruta' => '/recomendados', 'icono' => 'Star'],
        ['clave' => 'favoritos', 'nombre' => 'Mis favoritos', 'ruta' => '/favoritos', 'icono' => 'Heart'],
        ['clave' => 'fabricantes_verificados', 'nombre' => 'Fabricantes verificados', 'ruta' => '/fabricantes-verificados', 'icono' => 'Factory'],
    ];

    /** [rol, módulo, sección, orden de sección, orden] */
    private const PERMISOS = [
        ['administrador', 'catalogo_moderacion', 'Plataforma', 2, 40], ['administrador', 'recomendaciones', 'Plataforma', 2, 50],
        ['gerencia', 'catalogo_moderacion', 'Plataforma', 2, 40], ['gerencia', 'recomendaciones', 'Plataforma', 2, 50],
        ['comercial', 'catalogo_moderacion', 'Plataforma', 2, 40], ['comercial', 'recomendaciones', 'Plataforma', 2, 50],
        ['fabricante', 'mis_productos', 'Mi taller', 1, 20],
        ['comprador', 'catalogo', 'Mi cuenta', 1, 20], ['comprador', 'recomendados', 'Mi cuenta', 1, 30],
        ['comprador', 'favoritos', 'Mi cuenta', 1, 40], ['comprador', 'fabricantes_verificados', 'Mi cuenta', 1, 50],
    ];

    public function up(): void
    {
        $ahora = now();
        foreach (self::CATEGORIAS as $i => $nombre) {
            DB::table('categorias')->updateOrInsert(['nombre' => $nombre], ['activa' => true, 'orden' => $i + 1, 'created_at' => $ahora, 'updated_at' => $ahora]);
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
        DB::table('configuracion')->whereIn('clave', array_column(self::CONFIGURACION, 'clave'))->delete();
        DB::table('categorias')->whereIn('nombre', self::CATEGORIAS)->delete();
    }
};
