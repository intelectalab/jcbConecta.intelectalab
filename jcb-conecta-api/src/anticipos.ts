import { adjuntar, conArchivos } from './archivos.ts'
import { avisarEmpresa, avisarModulo } from './avisos.ts'
import { actualizar, base, insertar, transaccion, type Base, type Fila } from './base.ts'
import { anotar } from './bitacora.ts'
import { aMonto, centavos, dolares, sumar } from './dinero.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { dia, paraBase } from './fechas.ts'
import type { Archivo } from './formulario.ts'
import { ANTICIPO_POR_VINCULAR, anticipoRecibido, anticipoSugerido, etapa, exigirOperacionNueva, ordenes, type Orden } from './ordenes.ts'
import { puede } from './permisos.ts'
import type { Contexto } from './ruta.ts'
import { codigo } from './secuencias.ts'
import { esAdministrador, type Usuario } from './usuario.ts'

/** ADVANCE CONTROL: registro, verificación, confirmación, vínculo con una orden, reembolso y cierre. */
export const ESTADOS_ANTICIPO = ['Pendiente', 'En verificación', 'Observado', 'Confirmado', 'Comprometido', 'Aplicado', 'Reembolsado', 'Cerrado']
/** Acción de JCB: estados de origen, estado final y etiqueta. «Aplicado» lo pone la orden al entregarse (P-07). */
export const ACCIONES_ANTICIPO: Record<string, [origen: string[], destino: string, etiqueta: string]> = {
  verificar: [['Pendiente'], 'En verificación', 'Verificar pago'], habilitar: [['En verificación'], 'Comprometido', 'Habilitar la orden'], confirmar: [['En verificación'], 'Confirmado', 'Confirmar'], observar: [['Pendiente', 'En verificación'], 'Observado', 'Pedir corrección'],
  vincular: [['Confirmado'], 'Comprometido', 'Vincular a orden'], reembolsar: [['Confirmado'], 'Reembolsado', 'Reembolsar'], cerrar_aplicado: [['Aplicado'], 'Cerrado', 'Cerrar'], cerrar_reembolsado: [['Reembolsado'], 'Cerrado', 'Cerrar'],
}
/** «Habilitar» confirma y vincula de una vez a la orden que indicó el comprador (o a la que se elija). */
const DE_DOS_PERSONAS = ['habilitar', 'confirmar', 'vincular']
const CON_ORDEN = ['habilitar', 'vincular']

/**
 * D-31: por qué esta persona no puede hacer la acción (null si puede). Finanzas verifica y Gerencia confirma y vincula: nunca la misma
 * persona. El Administrador puede hacer ambas y la bitácora lo señala.
 */
function motivoNoPuede(a: Fila, accion: string, u: Usuario): string | null {
  if (esAdministrador(u)) return null
  const aprueba = puede(u, 'advance', 'aprobar')
  if (['habilitar', 'confirmar', 'vincular', 'reembolsar'].includes(accion) && !aprueba) return 'Confirmar, vincular o reembolsar un anticipo requiere el nivel «Aprobar» en ADVANCE CONTROL.'
  if (accion === 'verificar' && aprueba) return 'El pago lo verifica Finanzas; tú lo confirmas después.'
  if (!puede(u, 'advance', 'editar')) return 'Tu nivel en ADVANCE CONTROL es solo de consulta.'
  return DE_DOS_PERSONAS.includes(accion) && a.verificado_por === u.id ? 'Verificaste este pago: debe confirmarlo y vincularlo otra persona.' : null
}
export const accionesDe = (a: Fila, u: Usuario) => Object.fromEntries(Object.entries(ACCIONES_ANTICIPO).filter(([k, [origen]]) => origen.includes(a.estado) && (k !== 'habilitar' || a.orden_sugerida_id !== null) && motivoNoPuede(a, k, u) === null).map(([k, v]) => [k, v[2]]))

export async function anticipo(id: number, tx: Base = base): Promise<Fila> {
  const a = await tx.una('SELECT * FROM anticipos WHERE id = $1 AND deleted_at IS NULL', [id])
  if (!a) throw new ErrorApi(404, 'El anticipo no existe.')
  return a
}
export const listarAnticipos = (compradorId: number | null, ids: number[] | null = null) => base.filas(`SELECT a.*, c.razon_social AS comprador, o.codigo AS orden, s.codigo AS orden_sugerida, v.name AS verificador, k.name AS confirmador
  FROM anticipos a JOIN compradores c ON c.id = a.comprador_id LEFT JOIN ordenes o ON o.id = a.orden_id AND o.deleted_at IS NULL LEFT JOIN ordenes s ON s.id = a.orden_sugerida_id AND s.deleted_at IS NULL
  LEFT JOIN users v ON v.id = a.verificado_por AND v.deleted_at IS NULL LEFT JOIN users k ON k.id = a.confirmado_por AND k.deleted_at IS NULL
  WHERE a.deleted_at IS NULL AND ($1::bigint IS NULL OR a.comprador_id = $1) AND ($2::bigint[] IS NULL OR a.id = ANY($2)) ORDER BY a.id DESC`, [compradorId, ids])
/** Lo justo para filtrar, contar y paginar (E78). */
export const anticiposLivianos = (compradorId: number | null) => base.filas(`SELECT a.id, a.codigo, a.estado, a.monto, a.referencia, a.fecha_pago, c.razon_social AS comprador, o.codigo AS orden, s.codigo AS orden_sugerida
  FROM anticipos a JOIN compradores c ON c.id = a.comprador_id LEFT JOIN ordenes o ON o.id = a.orden_id AND o.deleted_at IS NULL LEFT JOIN ordenes s ON s.id = a.orden_sugerida_id AND s.deleted_at IS NULL
  WHERE a.deleted_at IS NULL AND ($1::bigint IS NULL OR a.comprador_id = $1) ORDER BY a.id DESC`, [compradorId])
/** Montos por estado, con la misma regla en ADVANCE CONTROL, Mis anticipos y los paneles. */
export function indicadoresAnticipos(lista: Fila[]) {
  const suma = (...estados: string[]) => aMonto(sumar(lista.filter((a) => estados.includes(a.estado)), (a) => a.monto))
  return { por_verificar: suma('Pendiente', 'En verificación'), disponibles: suma('Confirmado'), comprometidos: suma('Comprometido'), aplicados: suma('Aplicado') }
}

/** Órdenes sin iniciar ni anticipo: a estas se puede vincular uno. */
export const vinculables = (compradorId: number, tx: Base = base) =>
  ordenes(tx, 'o.comprador_id = $1 AND o.cancelada_at IS NULL AND o.hito_actual = 0 AND NOT EXISTS (SELECT 1 FROM anticipos a WHERE a.orden_id = o.id AND a.deleted_at IS NULL)', [compradorId], [], 'o.id')
/** Las que además no tienen otro pago por verificar: el comprador elige una al registrar su pago. */
export async function sinPago(compradorId: number, tx: Base = base): Promise<Orden[]> {
  const ocupadas = new Set((await tx.filas('SELECT orden_sugerida_id AS id FROM anticipos WHERE estado = ANY($1) AND orden_sugerida_id IS NOT NULL AND deleted_at IS NULL', [ANTICIPO_POR_VINCULAR])).map((f) => f.id))
  return (await vinculables(compradorId, tx)).filter((o) => !ocupadas.has(o.id)).reverse()
}
/** E12: el anticipo debe cubrir lo que pide la condición de pago. */
export const cubre = (a: Fila, o: Orden) => centavos(a.monto) >= anticipoSugerido(o)

const POR_VERIFICAR_MAXIMO = 20
export async function registrarAnticipo(c: Contexto, comprador: Fila, d: Record<string, any>, comprobante: Archivo): Promise<{ id: number; codigo: string }> {
  const a = await conArchivos((guardar) => transaccion(async (tx) => {
    let sugerida: Fila | undefined
    if (Number(d.orden_id)) {
      sugerida = await tx.una('SELECT id, codigo FROM ordenes WHERE id = $1 AND comprador_id = $2 AND deleted_at IS NULL FOR UPDATE', [d.orden_id, comprador.id])
      if (!sugerida) throw errorValidacion({ orden_id: 'La orden no existe.' })
      // E6: la misma regla que al vincular, y sin otro anticipo por verificar.
      if (!(await sinPago(comprador.id, tx)).some((o) => o.id === sugerida!.id)) throw errorValidacion({ orden_id: `La orden ${sugerida.codigo} ya tiene anticipo o ya inició; registra el pago sin orden o elige otra.` })
    }
    // La secuencia queda bloqueada: dos registros a la vez no pasan con el mismo número de operación.
    const cod = await codigo(tx, 'AN')
    // E98: un mismo pago escrito de varias formas no llena la bandeja de quien verifica.
    if ((await tx.una("SELECT count(*) AS n FROM anticipos WHERE comprador_id = $1 AND estado IN ('Pendiente', 'En verificación') AND deleted_at IS NULL", [comprador.id]))!.n >= POR_VERIFICAR_MAXIMO) {
      throw errorValidacion({ referencia: `Tienes ${POR_VERIFICAR_MAXIMO} pagos por verificar. Espera a que JCB los revise antes de registrar otro.` })
    }
    const monto = centavos(d.monto)
    const id = await insertar(tx, 'anticipos', { codigo: cod, comprador_id: comprador.id, orden_sugerida_id: sugerida?.id, monto: aMonto(monto), referencia: d.referencia, referencia_clave: await exigirOperacionNueva(tx, d.referencia),
      fecha_pago: d.fecha_pago, estado: 'Pendiente', ...await adjuntar(guardar, comprobante, `anticipos/${comprador.id}`, 'comprobante'), created_by: c.usuario.id, updated_by: c.usuario.id })
    await anotar(tx, c, `Registró el anticipo ${cod} por ${dolares(monto)}${sugerida ? ` para ${sugerida.codigo}` : ''}`, 'ADVANCE CONTROL', ['Anticipo', id])
    return { id, codigo: cod }
  }))
  await avisarModulo('advance', `Anticipo ${a.codigo} por verificar`, `/advance-control?abrir=${a.id}`)
  return a
}

/**
 * E52: la orden y el anticipo se bloquean y se leen de nuevo antes de decidir. Así un anticipo no habilita dos órdenes ni se reembolsa
 * mientras otra persona lo vincula. Orden de bloqueo: orden, luego anticipo (igual al cancelar).
 */
export async function moverAnticipo(c: Contexto, id: number, accion: string, elegida: number | null, motivo: string | null): Promise<string> {
  const [origen, destino] = ACCIONES_ANTICIPO[accion]!
  const u = c.usuario
  const conOrden = CON_ORDEN.includes(accion)
  const { a, orden } = await transaccion(async (tx) => {
    const ordenId = elegida ?? (accion === 'habilitar' ? (await anticipo(id, tx)).orden_sugerida_id : null)
    if (conOrden) await tx.una('SELECT id FROM ordenes WHERE id = $1 FOR UPDATE', [ordenId])
    await tx.una('SELECT id FROM anticipos WHERE id = $1 FOR UPDATE', [id])
    const actual = await anticipo(id, tx)
    if (!origen.includes(actual.estado)) throw errorValidacion({ accion: `El anticipo está «${actual.estado}».` })
    const error = motivoNoPuede(actual, accion, u)
    if (error) throw new ErrorApi(403, error)
    // Solo el Administrador llega aquí habiendo verificado él mismo.
    const misma = DE_DOS_PERSONAS.includes(accion) && actual.verificado_por === u.id ? '. Verificó y habilitó la misma persona' : ''
    const ahora = paraBase()
    const comun = { estado: destino, updated_by: u.id }
    if (!conOrden) {
      await actualizar(tx, 'anticipos', id, { ...comun, ...(accion === 'verificar' ? { verificado_por: u.id, verificado_at: ahora } : accion === 'confirmar' ? { confirmado_por: u.id, confirmado_at: ahora } : accion === 'observar' ? { motivo_observacion: motivo } : {}) })
      await anotar(tx, c, `ADVANCE CONTROL · ${actual.codigo} → ${destino}${accion === 'observar' ? ` (${motivo})` : ''}${misma}`, 'ADVANCE CONTROL', ['Anticipo', id])
      return { a: actual, orden: undefined }
    }
    const o = (await vinculables(actual.comprador_id, tx)).find((x) => x.id === ordenId)
    if (!o) throw errorValidacion({ orden_id: 'Solo se vincula a una orden del mismo comprador, sin anticipo y sin iniciar.' })
    if (!cubre(actual, o)) throw errorValidacion({ orden_id: `El anticipo (${dolares(centavos(actual.monto))}) no cubre lo que pide la condición de pago de ${o.codigo} (${dolares(anticipoSugerido(o))}).` })
    if (accion === 'habilitar') await anotar(tx, c, `ADVANCE CONTROL · ${actual.codigo} → Confirmado${misma}`, 'ADVANCE CONTROL', ['Anticipo', id])
    await actualizar(tx, 'anticipos', id, { ...comun, ...(accion === 'habilitar' ? { confirmado_por: u.id, confirmado_at: ahora } : {}), orden_id: o.id, vinculado_por: u.id, vinculado_at: ahora })
    // Hito 1 «Anticipo confirmado»: lo registra JCB al comprometer el anticipo.
    await tx.ejecutar('UPDATE orden_hitos SET fecha_real = $2, registrado_por = $3, updated_at = $2 WHERE orden_id = $1 AND numero = 1', [o.id, ahora, u.id])
    await actualizar(tx, 'ordenes', o.id, { hito_actual: 1, updated_by: u.id })
    await anotar(tx, c, `ADVANCE CONTROL · ${actual.codigo} comprometido a ${o.codigo}${misma}`, 'ADVANCE CONTROL', ['Anticipo', id])
    return { a: actual, orden: o }
  })
  if (orden) await avisarEmpresa({ tipo: 'fabricante', id: orden.fabricante_id }, 'avance_orden', `${orden.codigo}: Anticipo confirmado. Puedes iniciar la producción cuando ambas partes acepten los términos.`, `/mis-ordenes/${orden.id}`)
  if (accion === 'verificar') await avisarModulo('advance', `Anticipo ${a.codigo} verificado: falta confirmarlo`, `/advance-control?abrir=${id}`)
  await avisarEmpresa({ tipo: 'comprador', id: a.comprador_id }, 'anticipo_confirmado', accion === 'observar' ? `Corrige tu pago ${a.codigo}: ${motivo} Regístralo de nuevo con el dato corregido.` : `Tu anticipo ${a.codigo} ahora está: ${destino}`, `/mis-anticipos?abrir=${id}`)
  return `Anticipo ${a.codigo}: ${destino}.`
}

/**
 * Estado de cuenta del comprador (regla 5). Cargos: el total de cada orden vigente (P-58). Abonos: anticipos recibidos (E60) y saldos
 * confirmados. Los anticipos en otros estados se listan sin sumar. Si los abonos superan a los cargos, la diferencia es saldo a favor.
 */
export async function estadoCuenta(comprador: Fila) {
  const [lista, pagos] = await Promise.all([ordenes(base, 'o.comprador_id = $1', [comprador.id], [], 'o.id'), base.filas('SELECT * FROM anticipos WHERE comprador_id = $1 AND deleted_at IS NULL ORDER BY id', [comprador.id])])
  const mov: { fecha: string; lugar: number; concepto: string; estado: string; cargo: number; abono: number; no_suma: boolean }[] = []
  for (const o of lista) {
    mov.push({ fecha: dia(o.created_at), lugar: 0, concepto: `Orden ${o.codigo} · ${o.producto}`, estado: etapa(o), cargo: o.cancelada_at ? 0 : centavos(o.total_comprador), abono: 0, no_suma: Boolean(o.cancelada_at) })
    if (o.saldo_pagado_at) mov.push({ fecha: dia(o.saldo_pagado_at), lugar: 2, concepto: `Pago del saldo ${o.codigo} · ${o.saldo_referencia}`, estado: 'Pagado', cargo: 0, abono: centavos(o.saldo_monto), no_suma: false })
  }
  for (const a of pagos) mov.push({ fecha: a.fecha_pago, lugar: 1, concepto: `Anticipo ${a.codigo} · ${a.referencia}`, estado: a.estado, cargo: 0, abono: anticipoRecibido(a) ? centavos(a.monto) : 0, no_suma: !anticipoRecibido(a) })
  let saldo = 0
  const movimientos = mov.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.lugar - b.lugar).map(({ lugar: _, cargo, abono, ...m }) => ({ ...m, cargo: aMonto(cargo), abono: aMonto(abono), saldo: aMonto(saldo += cargo - abono) }))
  return { comprador: comprador.razon_social, indicadores: { anticipos_confirmados: aMonto(sumar(pagos.filter(anticipoRecibido), (a) => a.monto)), ordenes: aMonto(sumar(lista, (o) => o.total_comprador)), cantidad_ordenes: lista.length,
    saldo_por_pagar: aMonto(Math.max(0, saldo)), saldo_a_favor: aMonto(Math.max(0, -saldo)) }, movimientos }
}
