<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * F2-3 Almacén (datos). Repetible.
 *  - Puntos de control iniciales de la inspección (P-53), solo si la lista está vacía: después los cambia JCB en Configuración.
 *  - Lote (LT-0001) para cada recepción anterior, en orden de registro.
 *  - Nombres de menú del prototipo: «Recepción e inspección» y «Almacén e inventario».
 */
return new class extends Migration
{
    private const PUNTOS = [
        ['Costuras', 'Puntadas parejas, sin hilos sueltos ni costuras abiertas.'],
        ['Tallas', 'Medidas y etiqueta de talla según la ficha del producto.'],
        ['Etiquetas', 'Etiquetas de marca, composición y cuidado completas y legibles.'],
        ['Empaque', 'Prendas dobladas, embolsadas y en cajas rotuladas sin daños.'],
    ];

    private const NOMBRES = ['recepcion' => ['Recepción y logística', 'Recepción e inspección'], 'almacen' => ['Almacén', 'Almacén e inventario']];

    public function up(): void
    {
        $ahora = now();
        foreach (self::NOMBRES as $clave => [, $nuevo]) {
            DB::table('modulos')->where('clave', $clave)->update(['nombre' => $nuevo, 'updated_at' => $ahora]);
        }
        if (! DB::table('puntos_control')->exists()) {
            foreach (self::PUNTOS as $i => [$nombre, $descripcion]) {
                DB::table('puntos_control')->insert(['nombre' => $nombre, 'descripcion' => $descripcion, 'activo' => true, 'orden' => $i + 1,
                    'created_at' => $ahora, 'updated_at' => $ahora]);
            }
        }

        $sinLote = DB::table('recepciones')->whereNull('lote')->orderBy('id')->pluck('id');
        if ($sinLote->isNotEmpty()) {
            DB::table('secuencias')->insertOrIgnore(['clave' => 'LT', 'ultimo' => 0, 'created_at' => $ahora, 'updated_at' => $ahora]);
            $ultimo = (int) DB::table('secuencias')->where('clave', 'LT')->value('ultimo');
            foreach ($sinLote as $id) {
                $ultimo++;
                DB::table('recepciones')->where('id', $id)->update(['lote' => 'LT-'.str_pad((string) $ultimo, 4, '0', STR_PAD_LEFT)]);
            }
            DB::table('secuencias')->where('clave', 'LT')->update(['ultimo' => $ultimo, 'updated_at' => $ahora]);
        }
        $this->olvidarMenus();
    }

    public function down(): void
    {
        foreach (self::NOMBRES as $clave => [$anterior]) {
            DB::table('modulos')->where('clave', $clave)->update(['nombre' => $anterior]);
        }
        DB::table('recepciones')->update(['lote' => null]);
        DB::table('secuencias')->where('clave', 'LT')->delete();
        DB::table('puntos_control')->delete();
        $this->olvidarMenus();
    }

    /** El menú de cada rol se guarda en caché con el nombre de los módulos. */
    private function olvidarMenus(): void
    {
        foreach (DB::table('roles')->pluck('id') as $id) {
            cache()->forget("rol:{$id}:modulos");
            cache()->forget("rol:{$id}:niveles");
        }
    }
};
