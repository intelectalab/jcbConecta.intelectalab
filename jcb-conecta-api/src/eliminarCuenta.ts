import { base, type Base } from './base.ts'
import { anotar } from './bitacora.ts'
import { ENTIDAD, TABLA } from './empresas.ts'
import { errorValidacion } from './errores.ts'
import { CASO_EN_CURSO, ordenes, pendienteComprador, SOLICITUD_PENDIENTE } from './ordenes.ts'
import { borrarConHijos } from './papelera.ts'
import type { Contexto } from './ruta.ts'
import { cerrarTodas } from './sesion.ts'
import type { Usuario } from './usuario.ts'

/**
 * Eliminar la cuenta de una empresa (P-79, requisito de las tiendas): con trabajo pendiente no se puede. Sin pendientes, la empresa y sus
 * usuarios quedan con borrado lógico y se conservan sus órdenes, pagos, expedientes y conversaciones.
 */
export async function pendientes(u: Usuario, tx: Base = base): Promise<{ clave: string; cantidad: number; texto: string }[]> {
  const e = u.empresa
  if (!e) return []
  const comprador = e.tipo === 'comprador'
  // En curso: sin entregar, o entregada con saldo por pagar (comprador).
  const abiertas = (await ordenes(tx, `o.${e.tipo}_id = $1 AND o.cancelada_at IS NULL`, [e.id])).filter((o) => o.hito_actual < 6 || (comprador && pendienteComprador(o) > 0)).length
  const n = (await tx.una(`SELECT (SELECT count(*) FROM casos WHERE ${e.tipo}_id = $1 AND estado = ANY($2) AND deleted_at IS NULL) AS casos,
    ${comprador ? "(SELECT count(*) FROM anticipos WHERE comprador_id = $1 AND estado IN ('Pendiente', 'En verificación', 'Confirmado', 'Comprometido') AND deleted_at IS NULL AND $3::text[] IS NOT NULL)"
      : '(SELECT count(*) FROM solicitudes_pago_fabricante s JOIN ordenes o ON o.id = s.orden_id AND o.deleted_at IS NULL WHERE o.fabricante_id = $1 AND s.estado = ANY($3) AND s.deleted_at IS NULL)'} AS dinero`, [e.id, CASO_EN_CURSO, SOLICITUD_PENDIENTE]))!
  const linea = (clave: string, cantidad: number, uno: string, varios: string) => ({ clave, cantidad, texto: cantidad === 1 ? uno : varios })
  return [linea('ordenes', abiertas, 'orden en curso', 'órdenes en curso'), linea('reclamos', n.casos, 'reclamo, devolución o cancelación abierto', 'reclamos, devoluciones o cancelaciones abiertos'),
    comprador ? linea('anticipos', n.dinero, 'anticipo sin aplicar ni devolver', 'anticipos sin aplicar ni devolver') : linea('pagos', n.dinero, 'pago por cobrar', 'pagos por cobrar')].filter((p) => p.cantidad > 0)
}
export async function eliminarCuenta(tx: Base, c: Contexto): Promise<void> {
  const e = c.usuario.empresa
  if (e) await tx.una(`SELECT id FROM ${TABLA[e.tipo]} WHERE id = $1 FOR UPDATE`, [e.id])
  const faltan = await pendientes(c.usuario, tx)
  if (faltan.length) throw errorValidacion({ password: `No puedes eliminar tu cuenta todavía. Primero cierra: ${faltan.map((p) => `${p.cantidad} ${p.texto}`).join(', ')}.` })
  await anotar(tx, c, `Eliminó su cuenta${e ? ` (${ENTIDAD[e.tipo]} ${e.razon_social})` : ''}`, 'Mi cuenta', ['User', c.usuario.id])
  const usuarios = e ? await tx.filas(`SELECT id FROM users WHERE ${e.tipo}_id = $1 AND deleted_at IS NULL`, [e.id]) : [c.usuario]
  for (const u of usuarios) await cerrarTodas(u.id, 0, tx)
  await (e ? borrarConHijos(tx, TABLA[e.tipo], e.id) : borrarConHijos(tx, 'users', c.usuario.id))
}
