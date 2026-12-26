<?php

use App\Support\Esquema;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * D-40: PostgreSQL distingue mayúsculas y tildes; MySQL no. En los correos, códigos y nombres que no se repiten se usa
 * una comparación que no las distingue, para que «Ana@x.pe» y «ana@x.pe» sigan siendo la misma cuenta.
 * En MySQL no cambia nada.
 */
return new class extends Migration
{
    private const COLUMNAS = [
        'users' => 'email', 'password_reset_tokens' => 'email', 'password_creation_tokens' => 'email', 'cupones' => 'codigo',
        'compradores' => 'codigo_referido', 'fabricantes' => 'codigo_referido', 'categorias' => 'nombre', 'puntos_control' => 'nombre',
        'tramos_exportacion' => 'nombre', 'tributos' => 'nombre', 'ubicaciones' => 'codigo',
    ];

    public function up(): void
    {
        if (! Esquema::esPostgres()) {
            return;
        }
        DB::statement('CREATE EXTENSION IF NOT EXISTS unaccent');
        DB::statement("CREATE COLLATION IF NOT EXISTS sin_mayusculas (provider = icu, locale = 'es-u-ks-level1', deterministic = false)");
        foreach (self::COLUMNAS as $tabla => $columna) {
            $this->comparar($tabla, $columna, 'sin_mayusculas');
        }
    }

    public function down(): void
    {
        if (! Esquema::esPostgres()) {
            return;
        }
        foreach (self::COLUMNAS as $tabla => $columna) {
            $this->comparar($tabla, $columna, '"default"');
        }
        DB::statement('DROP COLLATION IF EXISTS sin_mayusculas');
        DB::statement('DROP EXTENSION IF EXISTS unaccent');
    }

    private function comparar(string $tabla, string $columna, string $orden): void
    {
        $largo = DB::selectOne('SELECT character_maximum_length AS n FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = ? AND column_name = ?', [$tabla, $columna])->n;
        DB::statement("ALTER TABLE {$tabla} ALTER COLUMN {$columna} TYPE varchar({$largo}) COLLATE {$orden}");
    }
};
