import { readdirSync, readFileSync } from 'node:fs'
import pg from 'pg'
import { config } from './config.ts'

/**
 * Pone al día la estructura de la base: aplica en orden los archivos de «base» que falten y los anota. Cada archivo se aplica completo o
 * no se aplica. Una base creada antes con Laravel ya tiene lo del primero: se comprueba y solo se anota.
 */
const CARPETA = new URL('../base/', import.meta.url)
const ULTIMA_DE_LARAVEL = '2026_12_30_100000_comparaciones_en_postgresql'

export async function migrar(base = config.base.database): Promise<string[]> {
  const c = new pg.Client({ ...config.base, database: base })
  await c.connect()
  const hechas: string[] = []
  try {
    // Dos servidores que arrancan a la vez no migran a la vez.
    await c.query("SELECT pg_advisory_lock(hashtext('migrar'))")
    const existe = async (tabla: string) => (await c.query('SELECT to_regclass($1) IS NOT NULL AS si', [`public.${tabla}`])).rows[0].si as boolean
    if (!(await existe('estructura'))) {
      const previa = await existe('users')
      if (previa && !((await existe('migrations')) && (await c.query('SELECT 1 FROM migrations WHERE migration = $1', [ULTIMA_DE_LARAVEL])).rowCount)) {
        throw new Error(`La base «${base}» ya tiene tablas, pero le faltan migraciones de Laravel. Aplícalas antes de continuar.`)
      }
      await c.query('CREATE TABLE public.estructura (archivo varchar(120) PRIMARY KEY, aplicado_at timestamptz NOT NULL DEFAULT now())')
      if (previa) await c.query("INSERT INTO public.estructura (archivo) VALUES ('0001_inicial.sql')")
    }
    const aplicados = new Set((await c.query('SELECT archivo FROM public.estructura')).rows.map((f) => f.archivo as string))
    for (const archivo of readdirSync(CARPETA).filter((a) => /^\d{4}_\w+\.sql$/.test(a) && !aplicados.has(a)).sort()) {
      try {
        await c.query('BEGIN')
        await c.query(readFileSync(new URL(archivo, CARPETA), 'utf8'))
        await c.query('INSERT INTO public.estructura (archivo) VALUES ($1)', [archivo])
        await c.query('COMMIT')
      } catch (e) {
        await c.query('ROLLBACK')
        throw new Error(`No se aplicó ${archivo}: ${(e as Error).message}`)
      }
      // El volcado inicial cambia opciones de la conexión, como dónde busca las tablas.
      await c.query('RESET ALL')
      hechas.push(archivo)
    }
    return hechas
  } finally {
    await c.end()
  }
}

if (import.meta.main) {
  const hechas = await migrar()
  console.info(hechas.length ? `Aplicado: ${hechas.join(', ')}` : 'La base ya está al día.')
}
