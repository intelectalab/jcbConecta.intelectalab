<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/** Cambios de estructura que se escriben distinto en MySQL y en PostgreSQL. */
class Esquema
{
    public static function esPostgres(): bool
    {
        return DB::connection()->getDriverName() === 'pgsql';
    }

    /** Cambia los valores permitidos de una columna de lista fija: ENUM en MySQL, CHECK en PostgreSQL. */
    public static function valores(string $tabla, string $columna, array $valores, ?string $porDefecto = null): void
    {
        $lista = "'".implode("','", $valores)."'";
        if (! self::esPostgres()) {
            DB::statement("ALTER TABLE {$tabla} MODIFY {$columna} ENUM({$lista}) NOT NULL".($porDefecto === null ? '' : " DEFAULT '{$porDefecto}'"));

            return;
        }
        DB::statement("ALTER TABLE {$tabla} DROP CONSTRAINT IF EXISTS {$tabla}_{$columna}_check");
        DB::statement("ALTER TABLE {$tabla} ADD CONSTRAINT {$tabla}_{$columna}_check CHECK ({$columna} IN ({$lista}))");
    }
}
