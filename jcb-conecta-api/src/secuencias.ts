import type { Base } from './base.ts'
import { paraBase } from './fechas.ts'

const crear = (tx: Base, clave: string) => tx.ejecutar('INSERT INTO secuencias (clave, ultimo, created_at, updated_at) VALUES ($1, 0, $2, $2) ON CONFLICT DO NOTHING', [clave, paraBase()])

/** Códigos correlativos sin huecos: el número se guarda en la misma transacción que el registro. */
export async function siguiente(tx: Base, clave: string): Promise<number> {
  await crear(tx, clave)
  return (await tx.una('UPDATE secuencias SET ultimo = ultimo + 1, updated_at = $2 WHERE clave = $1 RETURNING ultimo', [clave, paraBase()]))!.ultimo
}
/** Ordena procesos simultáneos sin gastar un número. */
export async function bloquear(tx: Base, clave: string): Promise<void> {
  await crear(tx, clave)
  await tx.una('SELECT ultimo FROM secuencias WHERE clave = $1 FOR UPDATE', [clave])
}
/** CT cotización, MU muestra, RC caso, SP solicitud de pago, AJ ajuste, C consolidado, CB cobro, PB publicidad, ON orden nacional, AN anticipo, LT lote, MV movimiento de almacén, TK ticket. */
export type Clave = 'CT' | 'MU' | 'RC' | 'SP' | 'AJ' | 'C' | 'CB' | 'PB' | 'ON' | 'AN' | 'LT' | 'MV' | 'TK'
export const codigo = async (tx: Base, clave: Clave) => `${clave}-${String(await siguiente(tx, clave)).padStart(4, '0')}`
/** OC-AAMM-NNN: correlativo por mes. */
export async function codigoOrden(tx: Base): Promise<string> {
  const mes = paraBase().slice(2, 7).replace('-', '')
  return `OC-${mes}-${String(await siguiente(tx, `OC-${mes}`)).padStart(3, '0')}`
}
