import { despachar, saldos } from './almacen.ts'
import { adjuntar, conArchivos } from './archivos.ts'
import { avisarEmpresa } from './avisos.ts'
import type { FastifyRequest } from 'fastify'
import { actualizar, base, insertar, transaccion, type Base, type Fila } from './base.ts'
import { anotar } from './bitacora.ts'
import { imagenDe } from './catalogo.ts'
import { aMonto } from './dinero.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { hoy } from './fechas.ts'
import type { Archivo } from './formulario.ts'
import { avisarHito, bloquearOrden, entregar, etapa, exigirSaldoPagado, exigirVigente, ordenes, pendienteComprador, saldoAlmacen, type Orden } from './ordenes.ts'
import type { Contexto } from './ruta.ts'
import { codigo } from './secuencias.ts'

/**
 * Embalaje y envío (P-20) y consolidados de exportación (F2-4, P-55, P-56). Un consolidado agrupa órdenes recibidas en JCB, con el
 * mismo destino y vía. El tracking solo avanza: el primer avance es la salida (ficha de envío y despacho del almacén) y el último,
 * «Entregado al comprador», registra la entrega de cada orden.
 */
export const VIAS = ['Aérea', 'Marítima', 'Terrestre']
export const ESTADOS = ['En preparación', 'En tránsito', 'Entregado']
/** El packing list lo genera CONECTA; los demás se suben. */
export const DOCUMENTOS: Record<string, string> = { factura_exportacion: 'Factura de exportación', packing_list: 'Packing list', guia_nacional: 'Guía de transporte nacional', guia_internacional: 'Guía aérea / conocimiento de embarque', certificado_origen: 'Certificado de origen' }
/** Último tramo de toda vía: es fijo y no se configura. */
export const ENTREGADO = 'Entregado al comprador'
const fallar = (campo: string, texto: string): never => { throw errorValidacion({ [campo]: texto }) }

// --- Embalaje y envío -------------------------------------------------------------------------------------------

export const estadoEnvio = (e: Fila | undefined) => (!e ? 'Sin datos' : e.fecha_entrega ? 'Entregada' : e.fecha_salida ? 'En tránsito' : 'Embalada')
/** Consolidado de cada orden, con sus datos completos. */
export async function consolidadosDe(ids: number[], tx: Base = base): Promise<Map<number, Fila>> {
  return new Map((await tx.filas('SELECT x.orden_id, k.* FROM consolidado_orden x JOIN consolidados k ON k.id = x.consolidado_id AND k.deleted_at IS NULL WHERE x.orden_id = ANY($1) ORDER BY x.id DESC', [ids])).map((k) => [k.orden_id, k]))
}
/** Ficha desde «Control de calidad»; la salida exige la mercadería en JCB y el saldo pagado (E70); la entrega, además, todo despachado (E57). */
export async function guardarEnvio(c: Contexto, id: number, d: Fila, foto?: Archivo): Promise<{ codigo: string; entregada: boolean }> {
  const { o, entrega } = await conArchivos((guardar) => transaccion(async (tx) => {
    const orden = await bloquearOrden(tx, id, ['envio', 'movimientos'])
    const e = orden.envio
    if (e?.fecha_entrega) fallar('fecha_entrega', 'El envío ya fue entregado: la ficha está cerrada.')
    exigirVigente(orden, 'orden')
    const k = (await consolidadosDe([id], tx)).get(id)
    if (k && ((d.fecha_salida && d.fecha_salida !== e?.fecha_salida) || d.fecha_entrega)) fallar('fecha_salida', `La orden viaja en el consolidado ${k.codigo}: su salida y su entrega se registran en «Consolidación y exportación».`)
    if (orden.hito_actual === 6) fallar('orden', 'La orden ya fue entregada al comprador.')
    if (orden.hito_actual < 3) fallar('orden', 'El embalaje se registra desde «Control de calidad».')
    if (d.fecha_salida && orden.hito_actual < 5) fallar('fecha_salida', 'La salida se registra cuando la mercadería fue recibida en JCB.')
    // E70: una salida nueva exige el saldo pagado. Una ficha que ya había salido se puede seguir corrigiendo.
    if (d.fecha_salida && d.fecha_salida !== e?.fecha_salida) exigirSaldoPagado(orden, 'fecha_salida')
    if (d.fecha_entrega) {
      exigirSaldoPagado(orden, 'fecha_entrega')
      if (!d.fecha_salida) fallar('fecha_entrega', 'Indica primero la fecha de salida.')
      const saldo = saldoAlmacen(orden)
      if (saldo > 0) fallar('fecha_entrega', `Aún quedan ${saldo} u. en el almacén: registra la salida a despacho antes de la entrega.`)
    }
    const { foto_nombre: _, ...imagen } = await adjuntar(guardar, foto, `ordenes/${id}/envio`, 'foto')
    const datos = { ...d, ...imagen, updated_by: c.usuario.id }
    if (e) await actualizar(tx, 'envios', e.id, datos)
    else await insertar(tx, 'envios', { ...datos, orden_id: id, created_by: c.usuario.id })
    await anotar(tx, c, `Ficha de embalaje y envío de ${orden.codigo}: ${estadoEnvio({ ...e, ...d })}`, 'Embalaje y envío', ['Orden', id])
    if (d.fecha_entrega) await entregar(tx, c, orden)
    return { o: orden, entrega: Boolean(d.fecha_entrega) }
  }))
  if (entrega) await avisarHito(c, o, 6)
  return { codigo: o.codigo, entregada: entrega }
}

// --- Consolidados -----------------------------------------------------------------------------------------------

/** Tramos activos de la vía, con el tramo final fijo. */
export const tramosDe = async (via: string, tx: Base = base): Promise<string[]> => [...(await tx.filas('SELECT nombre FROM tramos_exportacion WHERE via = $1 AND activo ORDER BY orden, id', [via])).map((t) => t.nombre), ENTREGADO]
/** Recibidas en JCB, vigentes, sin consolidado y sin envío propio que ya salió. */
const DISPONIBLE = `o.cancelada_at IS NULL AND o.hito_actual = 5 AND NOT EXISTS (SELECT 1 FROM consolidado_orden x JOIN consolidados k ON k.id = x.consolidado_id AND k.deleted_at IS NULL WHERE x.orden_id = o.id)
  AND NOT EXISTS (SELECT 1 FROM envios e WHERE e.orden_id = o.id AND e.deleted_at IS NULL AND e.fecha_salida IS NOT NULL)`
export const disponibles = () => ordenes(base, DISPONIBLE, [], ['envio', 'recepcion'])
const normalizar = (v: string | null) => (v ?? '').normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase()

export async function consolidado(id: number, tx: Base = base, bloquear = false): Promise<Fila> {
  const k = await tx.una(`SELECT * FROM consolidados WHERE id = $1 AND deleted_at IS NULL${bloquear ? ' FOR UPDATE' : ''}`, [id])
  if (!k) throw new ErrorApi(404, 'El registro no existe.')
  return k
}
const idsDe = async (tx: Base, k: number) => (await tx.filas('SELECT orden_id FROM consolidado_orden WHERE consolidado_id = $1 ORDER BY orden_id', [k])).map((f) => f.orden_id as number)

async function asignar(tx: Base, k: Fila, pedidas: number[]): Promise<number> {
  const ids = [...new Set(pedidas)]
  const actuales = await idsDe(tx, k.id)
  const nuevas = ids.filter((id) => !actuales.includes(id))
  // Dos consolidados a la vez no toman la misma orden: quedan bloqueadas, siempre en el mismo orden.
  await tx.filas('SELECT id FROM ordenes WHERE id = ANY($1) ORDER BY id FOR UPDATE', [nuevas])
  const validas = new Map((await ordenes(tx, `${DISPONIBLE} AND o.id = ANY($1)`, [nuevas], ['envio'])).map((o) => [o.id, o]))
  for (const id of nuevas) {
    const o = validas.get(id) ?? fallar('ordenes', 'Una de las órdenes ya no está disponible: debe estar recibida en JCB y sin otro consolidado ni envío propio.')
    if (normalizar(o.ciudad) !== normalizar(k.destino)) fallar('ordenes', `${o.codigo} va a ${o.ciudad}, no a ${k.destino}: un consolidado lleva un solo destino.`)
    if (o.envio?.via && o.envio.via !== k.via) fallar('ordenes', `${o.codigo} tiene la vía ${o.envio.via} en su ficha de envío: el consolidado es ${k.via}.`)
  }
  await tx.ejecutar('DELETE FROM consolidado_orden WHERE consolidado_id = $1 AND orden_id <> ALL($2)', [k.id, ids])
  for (const id of nuevas) await insertar(tx, 'consolidado_orden', { consolidado_id: k.id, orden_id: id })
  return ids.length
}
export async function crearConsolidado(c: Contexto, d: Fila, ids: number[]): Promise<{ id: number; codigo: string; ordenes: number }> {
  return transaccion(async (tx) => {
    const tramos = await tramosDe(d.via, tx)
    const cod = await codigo(tx, 'C')
    const autor = c.usuario.id
    const id = await insertar(tx, 'consolidados', { ...d, codigo: cod, estado: ESTADOS[0], tramos: JSON.stringify(tramos), tramo_actual: 0, created_by: autor, updated_by: autor })
    const n = await asignar(tx, { id, via: d.via, destino: d.destino }, ids)
    await insertar(tx, 'consolidado_tramos', { consolidado_id: id, indice: 0, nombre: tramos[0], fecha: hoy(), nota: 'Consolidado creado', registrado_por: autor })
    await anotar(tx, c, `Creó el consolidado ${cod} (${d.via} a ${d.destino}) con ${ids.length} orden(es)`, 'Exportación', ['Consolidado', id])
    return { id, codigo: cod, ordenes: n }
  })
}
/** Datos y órdenes del consolidado. Las órdenes solo cambian mientras está «En preparación». */
export async function cambiarConsolidado(c: Contexto, id: number, d: Fila, ids?: number[]): Promise<string> {
  return transaccion(async (tx) => {
    const k = await consolidado(id, tx, true)
    if (Object.keys(d).length) await actualizar(tx, 'consolidados', id, { ...d, updated_by: c.usuario.id })
    if (ids) {
      if (k.estado !== ESTADOS[0]) fallar('ordenes', 'El consolidado ya salió: sus órdenes no cambian.')
      await asignar(tx, k, ids)
    }
    await anotar(tx, c, `Actualizó el consolidado ${k.codigo}`, 'Exportación', ['Consolidado', id])
    return k.codigo
  })
}
export async function eliminarConsolidado(c: Contexto, id: number): Promise<string> {
  return transaccion(async (tx) => {
    const k = await consolidado(id, tx, true)
    if (k.estado !== ESTADOS[0]) fallar('consolidado', 'El consolidado ya salió: no se puede eliminar.')
    await tx.ejecutar('DELETE FROM consolidado_orden WHERE consolidado_id = $1', [id])
    await tx.ejecutar('UPDATE consolidados SET deleted_at = now() AT TIME ZONE \'America/Lima\', updated_at = now() AT TIME ZONE \'America/Lima\' WHERE id = $1', [id])
    await anotar(tx, c, `Eliminó el consolidado ${k.codigo}: sus órdenes quedan libres`, 'Exportación', ['Consolidado', id])
    return k.codigo
  })
}

/** Salida de una orden con el consolidado: ficha de envío completa y salida a despacho de todo su saldo. */
async function salidaDeOrden(tx: Base, c: Contexto, k: Fila, o: Orden, fecha: string): Promise<void> {
  const e = o.envio
  const datos = { consignatario: e?.consignatario || o.comprador, destino: k.destino, via: k.via, transportista: k.transportista, guia: k.guia, fecha_salida: fecha, ruta: e?.ruta || `Consolidado ${k.codigo}`, updated_by: c.usuario.id }
  if (e) await actualizar(tx, 'envios', e.id, datos)
  else o.envio = { ...datos, id: await insertar(tx, 'envios', { ...datos, orden_id: o.id, created_by: c.usuario.id }) }
  const lineas = [...saldos(o)].filter(([, cantidad]) => cantidad > 0).map(([v, cantidad]) => { const [color, talla] = v.split('|'); return { color: color || null, talla: talla || null, cantidad } })
  if (lineas.length) await despachar(tx, c, o, lineas, `Salida con el consolidado ${k.codigo}`)
}
/** Avanza el tracking hasta el tramo indicado (uno o más). */
export async function avanzarTramo(c: Contexto, id: number, tramo: number, fecha: string, nota: string | null): Promise<string> {
  const r = await transaccion(async (tx) => {
    const k = await consolidado(id, tx, true)
    const ultimo = k.tramos.length - 1
    if (tramo <= k.tramo_actual || tramo > ultimo) fallar('tramo', 'Elige un tramo posterior al actual: el tracking solo avanza.')
    const anterior = (await tx.una('SELECT max(fecha) AS fecha FROM consolidado_tramos WHERE consolidado_id = $1', [id]))!.fecha
    if (anterior && fecha < anterior) fallar('fecha', 'La fecha no puede ser anterior al último tramo registrado.')
    const ids = await idsDe(tx, id)
    if (!ids.length) fallar('tramo', 'El consolidado no tiene órdenes.')
    const sale = k.tramo_actual === 0
    const faltan = sale ? Object.entries({ bultos: 'bultos', peso_kg: 'peso', transportista: 'transportista', guia: 'guía' }).filter(([campo]) => k[campo] === null || k[campo] === '').map(([, texto]) => texto) : []
    if (faltan.length) fallar('tramo', `Para la salida completa en el consolidado: ${faltan.join(', ')}.`)
    const lista: Orden[] = []
    for (const orden of ids) lista.push(await bloquearOrden(tx, orden, ['envio', 'movimientos', 'recepcion']))
    if (sale) {
      for (const o of lista) {
        // E57: la mercadería no deja el almacén de JCB con saldo pendiente.
        exigirSaldoPagado(o, 'tramo')
        await salidaDeOrden(tx, c, k, o, fecha)
      }
    }
    for (let i = k.tramo_actual + 1; i <= tramo; i++) await insertar(tx, 'consolidado_tramos', { consolidado_id: id, indice: i, nombre: k.tramos[i], fecha, nota: i === tramo ? nota : null, registrado_por: c.usuario.id })
    const entrega = tramo === ultimo
    await actualizar(tx, 'consolidados', id, { tramo_actual: tramo, estado: ESTADOS[entrega ? 2 : 1], updated_by: c.usuario.id })
    if (entrega) {
      for (const o of lista) {
        await actualizar(tx, 'envios', o.envio!.id, { fecha_entrega: fecha, updated_by: c.usuario.id })
        await entregar(tx, c, o)
      }
    }
    await anotar(tx, c, `Tracking del consolidado ${k.codigo}: «${k.tramos[tramo]}» (${fecha})`, 'Exportación', ['Consolidado', id])
    return { k, lista, entrega, nombre: k.tramos[tramo] as string }
  })
  if (r.entrega) for (const o of r.lista) await avisarHito(c, o, 6)
  // Cada comprador recibe solo lo de sus órdenes (P-55).
  for (const suyas of Map.groupBy(r.lista, (o) => o.comprador_id).values()) for (const o of suyas) await avisarEmpresa({ tipo: 'comprador', id: o.comprador_id }, 'avance_orden', `${o.codigo} · exportación: ${r.nombre}`, '/seguimiento-exportacion')
  return `Tracking de ${r.k.codigo} actualizado: ${r.nombre}.`
}

export async function subirDocumentoExportacion(c: Contexto, id: number, tipo: string, a: Archivo, numero: string | null, fecha: string | null): Promise<void> {
  await conArchivos((guardar) => transaccion(async (tx) => {
    const k = await consolidado(id, tx, true)
    const { x_ruta: ruta, x_mime: mime, x_nombre: nombre } = await adjuntar(guardar, a, `consolidados/${id}`, 'x')
    const datos = { numero, fecha, ruta, mime, nombre, subido_por: c.usuario.id }
    const previo = await tx.una('SELECT id FROM documentos_exportacion WHERE consolidado_id = $1 AND tipo = $2', [id, tipo])
    if (previo) await actualizar(tx, 'documentos_exportacion', previo.id, datos)
    else await insertar(tx, 'documentos_exportacion', { consolidado_id: id, tipo, ...datos })
    await anotar(tx, c, `Cargó «${DOCUMENTOS[tipo]}» en el consolidado ${k.codigo}`, 'Exportación', ['Consolidado', id])
  }))
}

const filaExportacion = (r: FastifyRequest) => (o: Orden) => ({ id: o.id, codigo: o.codigo, comprador: o.comprador, comprador_id: o.comprador_id, ciudad: o.ciudad, fabricante: o.fabricante, fabricante_id: o.fabricante_id, producto: o.producto, producto_id: o.producto_id, cantidad: o.cantidad, etapa: etapa(o),
  bultos: o.envio?.bultos ?? null, peso_kg: o.envio?.peso_kg ?? null, via: o.envio?.via ?? null,
  imagen: imagenDe(r, o.imagen_id), recibido: o.recepcion ? { bultos: o.recepcion.bultos, peso_kg: o.recepcion.peso_kg } : null,
  // Con saldo pendiente la orden no sale de Lima (E57).
  falta: aMonto(pendienteComprador(o)) })
export async function pantallaExportacion(r: FastifyRequest) {
  const [libres, lista, enlaces, historial, documentos, tramos] = await Promise.all([disponibles(), base.filas('SELECT * FROM consolidados WHERE deleted_at IS NULL ORDER BY id DESC'), base.filas('SELECT consolidado_id, orden_id FROM consolidado_orden ORDER BY orden_id'),
    base.filas('SELECT t.*, u.name AS persona FROM consolidado_tramos t LEFT JOIN users u ON u.id = t.registrado_por AND u.deleted_at IS NULL ORDER BY t.indice, t.id'),
    base.filas('SELECT d.*, u.name AS persona FROM documentos_exportacion d LEFT JOIN users u ON u.id = d.subido_por AND u.deleted_at IS NULL ORDER BY d.id DESC'), Promise.all(VIAS.map(async (v) => [v, await tramosDe(v)]))])
  const porId = new Map((await ordenes(base, 'o.id = ANY($1)', [enlaces.map((x) => x.orden_id)], ['envio'])).map((o) => [o.id, o]))
  return {
    vias: VIAS, estados: ESTADOS, tramos: Object.fromEntries(tramos), disponibles: libres.map(filaExportacion(r)),
    consolidados: lista.map((k) => {
      const suyas = enlaces.filter((x) => x.consolidado_id === k.id).flatMap((x) => porId.get(x.orden_id) ?? [])
      return { id: k.id, codigo: k.codigo, via: k.via, destino: k.destino, estado: k.estado, bultos: k.bultos, peso_kg: k.peso_kg, volumen_m3: k.volumen_m3, transportista: k.transportista, guia: k.guia, observaciones: k.observaciones, creado: k.created_at,
        tramos: k.tramos, tramo_actual: k.tramo_actual, tramo: k.tramos[k.tramo_actual] ?? '', ordenes: suyas.map(filaExportacion(r)),
        historial: historial.filter((h) => h.consolidado_id === k.id).map((h) => ({ indice: h.indice, nombre: h.nombre, fecha: h.fecha, nota: h.nota, registrado_por: h.persona })),
        documentos: Object.entries(DOCUMENTOS).map(([tipo, titulo]) => {
          const d = documentos.find((x) => x.consolidado_id === k.id && x.tipo === tipo)
          const generado = tipo === 'packing_list'
          return { tipo, titulo, generado, cargado: generado ? suyas.length > 0 : Boolean(d), numero: d?.numero ?? null, fecha: d?.fecha ?? null, nombre: d?.nombre ?? null, subido_por: d?.persona ?? null }
        }) }
    }),
  }
}
/** Seguimiento del comprador: sus órdenes despachadas o recibidas en JCB. Nunca muestra datos de otros compradores (P-55). */
export async function seguimiento(r: FastifyRequest, compradorId: number) {
  const lista = await ordenes(base, 'o.comprador_id = $1 AND o.cancelada_at IS NULL AND o.hito_actual >= 4', [compradorId], ['envio'])
  const suyos = await consolidadosDe(lista.map((o) => o.id))
  const historial = await base.filas('SELECT consolidado_id, indice, fecha, nota FROM consolidado_tramos WHERE consolidado_id = ANY($1) ORDER BY indice, id', [[...suyos.values()].map((k) => k.id)])
  return lista.map((o) => {
    const k = suyos.get(o.id)
    const e = o.envio
    // Sin consolidado: la orden puede haber viajado con su propio envío.
    const propio = !k && e?.fecha_salida ? { via: e.via, transportista: e.transportista, guia: e.guia, salida: e.fecha_salida, entrega: e.fecha_entrega } : null
    const paso = (i: number) => historial.findLast((h) => h.consolidado_id === k!.id && h.indice === i)
    return { id: o.id, codigo: o.codigo, producto: o.producto, producto_id: o.producto_id, cantidad: o.cantidad, imagen: imagenDe(r, o.imagen_id), hito: o.hito_actual, etapa: etapa(o), bultos: e?.bultos ?? null, estado: k?.estado ?? (o.hito_actual === 6 ? ESTADOS[2] : propio ? ESTADOS[1] : 'Por consolidar'), envio_propio: propio,
      // Desde la salida: con quién viaja. No se dice que comparte el envío ni el total de bultos.
      transportista: k ? (k.tramo_actual > 0 ? k.transportista : null) : propio?.transportista ?? null, guia: k ? (k.tramo_actual > 0 ? k.guia : null) : propio?.guia ?? null,
      consolidado: k ? { codigo: k.codigo, via: k.via, destino: k.destino, estado: k.estado, tramo_actual: k.tramo_actual, tramos: k.tramos.map((nombre: string, i: number) => ({ nombre, fecha: paso(i)?.fecha ?? null, nota: paso(i)?.nota ?? null })) } : null }
  })
}
