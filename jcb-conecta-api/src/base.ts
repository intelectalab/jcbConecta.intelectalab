import pg from 'pg'
import { config } from './config.ts'
import { desdeBase } from './fechas.ts'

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

export const base = envolver(grupo)

/** Todo se guarda o no se guarda nada: la acción y su registro en la bitácora van juntos. */
export async function transaccion<T>(hacer: (tx: Base) => Promise<T>): Promise<T> {
  const c = await grupo.connect()
  let roto: Error | undefined
  try {
    await c.query('BEGIN')
    const r = await hacer(envolver(c))
    await c.query('COMMIT')
    return r
  } catch (e) {
    await c.query('ROLLBACK').catch((x: Error) => { roto = x })
    throw e
  } finally {
    c.release(roto)
  }
}
