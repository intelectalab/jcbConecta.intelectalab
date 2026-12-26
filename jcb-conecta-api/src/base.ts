import { AsyncLocalStorage } from 'node:async_hooks'
import pg from 'pg'
import { config } from './config.ts'
import { desdeBase, paraBase } from './fechas.ts'

// Los identificadores caben en un número de JavaScript; las fechas salen en ISO; los decimales quedan en texto (nunca flotante).
pg.types.setTypeParser(pg.types.builtins.INT8, Number)
pg.types.setTypeParser(pg.types.builtins.TIMESTAMP, desdeBase)
pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v)

export const grupo = new pg.Pool(config.base)
grupo.on('error', (e) => console.error('Conexión a PostgreSQL perdida:', e.message))

export type Fila = Record<string, any>
export interface Base {
  filas<T extends Fila = Fila>(sql: string, valores?: unknown[]): Promise<T[]>
  una<T extends Fila = Fila>(sql: string, valores?: unknown[]): Promise<T | undefined>
  ejecutar(sql: string, valores?: unknown[]): Promise<number>
}

function envolver(c: pg.Pool | pg.PoolClient): Base {
  return {
    filas: async <T extends Fila>(sql: string, valores?: unknown[]) => (await c.query<T>(sql, valores)).rows,
    una: async <T extends Fila>(sql: string, valores?: unknown[]) => (await c.query<T>(sql, valores)).rows[0],
    ejecutar: async (sql, valores) => (await c.query(sql, valores)).rowCount ?? 0,
  }
}

/**
 * E75: dentro de una transacción solo se usa su conexión («tx»). Si además pidiera otra, varias personas a la vez podrían ocupar todas las
 * conexiones esperando una más, y el servidor se detendría. Las pruebas fallan si ocurre; en el servidor queda anotado.
 */
const enTransaccion = new AsyncLocalStorage<{ abierta: boolean }>()
function exigirUnaConexion(): void {
  if (!enTransaccion.getStore()?.abierta) return
  const e = new Error('Se pidió otra conexión a la base dentro de una transacción: usa «tx».')
  if (process.env.NODE_ENV === 'test') throw e
  console.error(e.stack)
}
/** Para lo que corre de a uno mientras otra transacción guarda su turno, como las tareas programadas. */
export const aparte = <T>(hacer: () => Promise<T>): Promise<T> => enTransaccion.exit(hacer)

const general = envolver(grupo)
export const base: Base = {
  filas: async (sql, valores) => { exigirUnaConexion(); return general.filas(sql, valores) },
  una: async (sql, valores) => { exigirUnaConexion(); return general.una(sql, valores) },
  ejecutar: async (sql, valores) => { exigirUnaConexion(); return general.ejecutar(sql, valores) },
}

/** Todo se guarda o no se guarda nada: la acción y su registro en la bitácora van juntos. */
export async function transaccion<T>(hacer: (tx: Base) => Promise<T>): Promise<T> {
  exigirUnaConexion()
  const c = await grupo.connect()
  const estado = { abierta: true }
  let roto: Error | undefined
  try {
    await c.query('BEGIN')
    const r = await enTransaccion.run(estado, () => hacer(envolver(c)))
    await c.query('COMMIT')
    return r
  } catch (e) {
    await c.query('ROLLBACK').catch((x: Error) => { roto = x })
    throw e
  } finally {
    estado.abierta = false
    c.release(roto)
  }
}

/** «contiene», sin distinguir mayúsculas ni tildes. `n` es el número del valor, que lleva los «%». */
export const parecido = (columna: string, n: number) => `unaccent((${columna})::text COLLATE "default") ILIKE unaccent($${n})`

/** Los nombres de tabla y columna salen del código, nunca de la solicitud; se comprueba por si acaso. */
const columna = (n: string) => { if (!/^[a-z][a-z0-9_]*$/.test(n)) throw new Error(`Nombre no válido: ${n}`); return n }

/** Inserta una fila con sus fechas y devuelve su id. */
export async function insertar(tx: Base, tabla: string, datos: Fila): Promise<number> {
  const ahora = paraBase()
  const d = Object.entries({ ...datos, created_at: ahora, updated_at: ahora }).filter(([, v]) => v !== undefined)
  const f = await tx.una(`INSERT INTO ${columna(tabla)} (${d.map(([k]) => columna(k)).join(', ')}) VALUES (${d.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`, d.map(([, v]) => v))
  return f!.id
}
/** Cambia solo los datos que llegan. */
export async function actualizar(tx: Base, tabla: string, id: number, datos: Fila): Promise<void> {
  const d = Object.entries({ ...datos, updated_at: paraBase() }).filter(([, v]) => v !== undefined)
  await tx.ejecutar(`UPDATE ${columna(tabla)} SET ${d.map(([k], i) => `${columna(k)} = $${i + 2}`).join(', ')} WHERE id = $1`, [id, ...d.map(([, v]) => v)])
}
