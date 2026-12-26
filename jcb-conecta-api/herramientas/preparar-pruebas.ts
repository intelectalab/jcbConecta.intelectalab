import { execFileSync } from 'node:child_process'
import pg from 'pg'

/** Crea la base de pruebas con las migraciones de Laravel. Repetir solo cuando cambie la estructura. */
const e = process.env
const BASE = 'jcb_conecta_prueba'
const c = new pg.Client({ host: e.PG_HOST, port: Number(e.PG_PUERTO), user: e.PG_USUARIO, password: e.PG_CLAVE ?? '', database: 'postgres' })
await c.connect()
if (!(await c.query('SELECT 1 FROM pg_database WHERE datname = $1', [BASE])).rowCount) await c.query(`CREATE DATABASE ${BASE}`)
await c.end()
execFileSync('php', ['artisan', 'migrate:fresh', '--force', '--quiet'], {
  cwd: '../jcb-conecta-backend', stdio: 'inherit',
  env: { ...e, DB_CONNECTION: 'pgsql', DB_HOST: e.PG_HOST, DB_PORT: e.PG_PUERTO, DB_USERNAME: e.PG_USUARIO, DB_PASSWORD: e.PG_CLAVE, DB_DATABASE: BASE, CACHE_STORE: 'array' },
})
console.info(`Base ${BASE} lista.`)
