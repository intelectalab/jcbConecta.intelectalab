<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * D-40: crea la estructura en PostgreSQL, copia los datos de MySQL y compara las dos bases.
 * MySQL solo se lee. Se detiene si el destino ya tiene usuarios, salvo con --reemplazar.
 */
class CopiarAPostgres extends Command
{
    protected $signature = 'base:copiar-a-postgres {--reemplazar : Borra lo que haya en el destino} {--comparar : Solo compara, no copia}';

    protected $description = 'Copia la base de MySQL a PostgreSQL y compara filas, sumas y contenido';

    /** Datos pasajeros que no se copian. */
    private const OMITIR = ['cache', 'cache_locks', 'jobs', 'job_batches', 'failed_jobs', 'sessions'];

    public function handle(): int
    {
        $origen = DB::connection('mysql');
        $destino = DB::connection('pgsql_nueva');

        if (! $this->option('comparar')) {
            $hayDatos = Schema::connection('pgsql_nueva')->hasTable('users') && $destino->table('users')->exists();
            if ($hayDatos && ! $this->option('reemplazar')) {
                $this->error('La base de destino ya tiene datos. Usa --reemplazar para borrarlos y copiar de nuevo.');

                return self::FAILURE;
            }
            // Las migraciones usan la conexión por defecto: se cambia solo mientras se crean las tablas.
            $anterior = DB::getDefaultConnection();
            $this->call('migrate:fresh', ['--database' => 'pgsql_nueva', '--force' => true, '--quiet' => true]);
            DB::setDefaultConnection($anterior);
            $destino->transaction(fn () => $this->copiar($origen, $destino));
        }

        return $this->comparar($origen, $destino) ? self::SUCCESS : self::FAILURE;
    }

    private function tablas($origen): array
    {
        $todas = array_map(fn ($t) => array_values((array) $t)[0], $origen->select("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'"));

        return array_values(array_diff($todas, [...self::OMITIR, 'migrations']));
    }

    private function copiar($origen, $destino): void
    {
        $tablas = $this->tablas($origen);
        $destino->statement('SET LOCAL session_replication_role = replica'); // sin orden entre tablas relacionadas
        $destino->statement('TRUNCATE '.implode(', ', $tablas).' RESTART IDENTITY');
        foreach ($tablas as $tabla) {
            $orden = $this->clave($origen, $tabla);
            $consulta = $origen->table($tabla)->useWritePdo();
            foreach ($orden as $c) {
                $consulta->orderBy($c);
            }
            $consulta->chunk(300, function ($filas) use ($destino, $tabla) {
                $destino->table($tabla)->insert($filas->map(fn ($f) => (array) $f)->all());
            });
            if ($sec = $destino->selectOne("SELECT pg_get_serial_sequence(?, 'id') AS s FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = ? AND column_name = 'id'", [$tabla, $tabla])?->s) {
                $destino->select("SELECT setval(?, COALESCE((SELECT MAX(id) FROM {$tabla}), 1), (SELECT COUNT(*) > 0 FROM {$tabla}))", [$sec]);
            }
        }
    }

    private function clave($origen, string $tabla): array
    {
        $c = array_column($origen->select("SHOW KEYS FROM `{$tabla}` WHERE Key_name = 'PRIMARY'"), 'Column_name');

        return $c ?: [Schema::connection('mysql')->getColumnListing($tabla)[0]];
    }

    private function comparar($origen, $destino): bool
    {
        $iguales = true;
        $total = 0;
        foreach ($this->tablas($origen) as $tabla) {
            $a = $this->huellas($origen, $tabla);
            $b = $this->huellas($destino, $tabla);
            $total += count($a);
            if ($a != $b) {
                $iguales = false;
                $distintas = count(array_diff_assoc($a, $b)) + count(array_diff_key($b, $a));
                $this->error("{$tabla}: ".count($a).' filas en MySQL, '.count($b)." en PostgreSQL, {$distintas} distintas");
            }
        }
        // Referencias: al copiar se desactivó su control, así que se comprueban aparte.
        foreach ($destino->select("SELECT conrelid::regclass::text t, confrelid::regclass::text r, (SELECT attname FROM pg_attribute WHERE attrelid = conrelid AND attnum = conkey[1]) c, (SELECT attname FROM pg_attribute WHERE attrelid = confrelid AND attnum = confkey[1]) k FROM pg_constraint WHERE contype = 'f'") as $f) {
            $n = $destino->selectOne("SELECT COUNT(*) n FROM {$f->t} x WHERE x.{$f->c} IS NOT NULL AND NOT EXISTS (SELECT 1 FROM {$f->r} y WHERE y.{$f->k} = x.{$f->c})")->n;
            if ($n) {
                $iguales = false;
                $this->error("{$f->t}.{$f->c}: {$n} referencias sin registro en {$f->r}");
            }
        }
        $iguales ? $this->info("Las dos bases son iguales: {$total} filas comparadas una por una.") : $this->error('Hay diferencias: no usar la base nueva.');

        return $iguales;
    }

    /** Huella de cada fila, con los valores escritos de la misma forma en las dos bases. */
    private function huellas($conexion, string $tabla): array
    {
        $clave = $this->clave(DB::connection('mysql'), $tabla);
        $tipos = collect(Schema::connection('mysql')->getColumns($tabla))->keyBy('name');
        $res = [];
        foreach ($conexion->table($tabla)->get() as $fila) {
            $fila = (array) $fila;
            ksort($fila);
            foreach ($fila as $c => $v) {
                $fila[$c] = match (true) {
                    $v === null => null,
                    $tipos[$c]['type_name'] === 'json' => $this->ordenar(json_decode($v, true)),
                    is_bool($v) => (string) (int) $v,
                    default => (string) $v,
                };
            }
            $res[implode('|', array_map(fn ($c) => $fila[$c], $clave))] = md5(json_encode($fila));
        }
        ksort($res);

        return $res;
    }

    private function ordenar(mixed $v): mixed
    {
        if (is_array($v)) {
            array_is_list($v) ?: ksort($v);
            $v = array_map($this->ordenar(...), $v);
        }

        return $v;
    }
}
