import type { Base } from './base.ts'
import { paraBase } from './fechas.ts'

/** Cambia de lugar un registro de una lista de Configuración con su vecino y numera de nuevo la lista. */
export async function mover(tx: Base, tabla: 'tramos_exportacion' | 'puntos_control', id: number, direccion: string, condicion = 'true', valores: unknown[] = []): Promise<void> {
  const ids = (await tx.filas(`SELECT id, orden FROM ${tabla} WHERE ${condicion} ORDER BY orden, id FOR UPDATE`, valores)).map((f) => f.id as number)
  const i = ids.indexOf(id)
  const j = direccion === 'arriba' ? i - 1 : i + 1
  if (i < 0 || j < 0 || j >= ids.length) return
  ids[i] = ids[j]!
  ids[j] = id
  await tx.ejecutar(`UPDATE ${tabla} t SET orden = n.lugar, updated_at = $2 FROM unnest($1::bigint[]) WITH ORDINALITY AS n(id, lugar) WHERE t.id = n.id AND t.orden <> n.lugar`, [ids, paraBase()])
}
