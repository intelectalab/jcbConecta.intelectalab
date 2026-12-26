import type { Base } from './base.ts'
import { paraBase } from './fechas.ts'
import type { Token } from './sesion.ts'
import { usuarioPorId, type Usuario } from './usuario.ts'

interface Registro { accion: string; modulo: string; usuario?: Usuario; ip: string; entidad?: [tipo: string, id: number]; token?: Token }

/** Registra una acción. Recibe la transacción de la acción: si la acción falla, no queda registro, y al revés. */
export async function registrar(tx: Base, d: Registro): Promise<void> {
  let { accion, usuario } = d
  // V5 (D-29): lo que pasa al ver como otro usuario queda a nombre de quien mira.
  if (d.token?.visto_por && usuario) {
    const admin = await usuarioPorId(d.token.visto_por, tx)
    if (admin) { accion += ` (viendo como ${usuario.name})`; usuario = admin }
  }
  await tx.ejecutar('INSERT INTO bitacora (fecha, user_id, usuario, accion, modulo, entidad_tipo, entidad_id, ip) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
    [paraBase(), usuario?.id ?? null, usuario?.name ?? 'Sistema', [...accion].slice(0, 500).join(''), d.modulo, d.entidad?.[0] ?? null, d.entidad?.[1] ?? null, d.ip])
}

/** Quien hace la acción. Sin sesión (registro público) queda a nombre de «Sistema». */
export interface Actor { r: { ip: string }; usuario?: Usuario; token?: Token }
export const anotar = (tx: Base, { r, usuario, token }: Actor, accion: string, modulo: string, entidad: Registro['entidad']) =>
  registrar(tx, { accion, modulo, usuario, token, entidad, ip: r.ip })
