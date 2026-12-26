import pg from 'pg'
import { config } from '../src/config.ts'
import { migrar } from '../src/migrar.ts'

/** Crea de nuevo la base de pruebas. Se repite cuando cambia la estructura. */
const BASE = 'jcb_conecta_prueba'
const c = new pg.Client({ ...config.base, database: 'postgres' })
await c.connect()
await c.query(`DROP DATABASE IF EXISTS ${BASE} WITH (FORCE)`)
await c.query(`CREATE DATABASE ${BASE}`)
await c.end()
console.info(`Base ${BASE} lista: ${(await migrar(BASE)).join(', ')}`)
