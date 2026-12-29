import { adjuntar, conArchivos, type Guardar } from './archivos.ts'
import { avisarModulo } from './avisos.ts'
import { actualizar, base, insertar, transaccion, type Base, type Fila } from './base.ts'
import { anotar } from './bitacora.ts'
import { aMonto, centavos, cociente, dolares } from './dinero.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { diaONulo, paraBase } from './fechas.ts'
import type { Archivo } from './formulario.ts'
import { bloquearOrden, etapa, exigirVigente, ordenes, pagadoFabricante, saldoFabricante, totalFabricante, type Orden, type Relacion } from './ordenes.ts'
import type { Contexto } from './ruta.ts'
import { codigo } from './secuencias.ts'

/**
 * Compras y trading (F2-2): en la modalidad B, JCB compra al fabricante y vende al comprador. Cada paso guarda quién lo hizo y su
 * documento. El paso 2 se cumple solo, cuando el saldo del fabricante llega a cero. La factura de exportación se registra con su número y PDF (P-52).
 */
export const PASOS = ['Orden de compra nacional', 'Pago al proveedor', 'Propiedad de JCB', 'Ingreso a inventario', 'Factura de exportación']
const BITACORA = 'Compras y trading'
const RELACIONES: Relacion[] = ['nacional', 'pagos', 'ajustes']

/** Órdenes de modalidad B con anticipo confirmado. */
export const enTrading = () => ordenes(base, "o.modalidad = 'B' AND o.hito_actual >= 1", [], RELACIONES, 'o.id DESC', [])
export async function ordenTrading(id: number): Promise<Orden> {
  const [o] = await ordenes(base, "o.id = $1 AND o.modalidad = 'B' AND o.hito_actual >= 1", [id], RELACIONES)
  if (!o) throw new ErrorApi(404, 'La orden no está en trading (modalidad B con anticipo confirmado).')
  return o
}

function pasosDe(o: Orden, nombres: Map<number, string>) {
  const n = o.nacional
  const paso = (i: number, hecho: boolean, fecha: string | null | undefined, por: number | null | undefined, detalle: string | null = null) => ({ numero: i, nombre: PASOS[i - 1]!, hecho, fecha: hecho ? diaONulo(fecha) : null, por: hecho && por ? nombres.get(por) ?? null : null, detalle })
  return [paso(1, Boolean(n), n?.emitida_at, n?.emitida_por, n ? `${n.codigo} · ${dolares(centavos(n.monto))}` : null),
    paso(2, Boolean(n) && saldoFabricante(o) <= 0 && !o.cancelada_at, o.pagos!.at(-1)?.fecha, null, `Pagado ${dolares(pagadoFabricante(o))} de ${dolares(totalFabricante(o))}`),
    paso(3, Boolean(n?.propiedad_at), n?.propiedad_at, n?.propiedad_por, n?.factura_fabricante_numero ? `Factura del fabricante ${n.factura_fabricante_numero}` : null), paso(4, Boolean(n?.inventario_at), n?.inventario_at, n?.inventario_por),
    paso(5, Boolean(n?.factura_exportacion_at), n?.factura_exportacion_at, n?.factura_exportacion_por, n?.factura_exportacion_numero ?? null)]
}
/** La cadena de cada orden: costo, venta, margen, dueño de la mercadería y los 5 pasos. */
export async function resumenTrading(lista: Orden[]) {
  const ids = lista.flatMap((o) => [o.nacional?.emitida_por, o.nacional?.propiedad_por, o.nacional?.inventario_por, o.nacional?.factura_exportacion_por]).filter(Boolean)
  const nombres = new Map((await base.filas('SELECT id, name FROM users WHERE id = ANY($1) AND deleted_at IS NULL', [ids])).map((u) => [u.id as number, u.name as string]))
  const factura = (n: Fila | undefined, cual: string) => (n?.[`${cual}_numero`] ? { numero: n[`${cual}_numero`], archivo: n[`${cual}_ruta`] !== null } : null)
  return lista.map((o) => {
    const costo = totalFabricante(o)
    const venta = centavos(o.total_comprador)
    const pasos = pasosDe(o, nombres)
    return { id: o.id, codigo: o.codigo, producto: o.producto as string, producto_id: o.producto_id as number, cantidad: o.cantidad, imagen_id: o.imagen_id as number | null, comprador: o.comprador, comprador_id: o.comprador_id, fabricante: o.fabricante, fabricante_id: o.fabricante_id, etapa: etapa(o), cancelada: Boolean(o.cancelada_at), costo: aMonto(costo), venta: aMonto(venta),
      margen: aMonto(venta - costo), margen_pct: venta > 0 ? cociente((venta - costo) * 100, venta, 1) : 0, pagado: aMonto(pagadoFabricante(o)), saldo_fabricante: aMonto(saldoFabricante(o)), duenio: o.nacional?.propiedad_at ? 'JCB' : 'Fabricante',
      orden_nacional: o.nacional?.codigo ?? null, pasos_hechos: pasos.filter((p) => p.hecho).length, siguiente: o.cancelada_at ? null : pasos.find((p) => !p.hecho)?.nombre ?? null, pasos,
      factura_fabricante: factura(o.nacional, 'factura_fabricante'), factura_exportacion: factura(o.nacional, 'factura_exportacion') }
  })
}

/** Paso 1: emite la orden de compra nacional por el valor de la mercadería. */
export async function emitir(c: Contexto, id: number): Promise<string> {
  return transaccion(async (tx) => {
    const o = await bloquearOrden(tx, id, RELACIONES)
    exigirVigente(o, 'paso')
    if (o.nacional) throw errorValidacion({ paso: `Ya se emitió la orden de compra nacional ${o.nacional.codigo}.` })
    const cod = await codigo(tx, 'ON')
    const autor = c.usuario.id
    const n = await insertar(tx, 'ordenes_compra_nacionales', { codigo: cod, orden_id: id, monto: o.valor_mercaderia, emitida_por: autor, emitida_at: paraBase(), created_by: autor, updated_by: autor })
    await anotar(tx, c, `Emitió la orden de compra nacional ${cod} por ${dolares(centavos(o.valor_mercaderia))} (${o.codigo})`, BITACORA, ['OrdenCompraNacional', n])
    return cod
  })
}

/** Cambia la cadena de una orden: la bloquea, revisa el paso (devuelve el motivo si no se puede) y lo guarda. */
async function avanzar(c: Contexto, id: number, campo: string, revisar: (o: Orden, n: Fila) => string | null | false, datos: (tx: Base, o: Orden) => Promise<Fila>, texto: (o: Orden, n: Fila) => string): Promise<Orden> {
  return transaccion(async (tx) => {
    const o = await bloquearOrden(tx, id, RELACIONES)
    exigirVigente(o, 'paso')
    if (!o.nacional) throw errorValidacion({ paso: 'Emite primero la orden de compra nacional.' })
    const error = revisar(o, o.nacional)
    if (error) throw errorValidacion({ [campo]: error })
    await actualizar(tx, 'ordenes_compra_nacionales', o.nacional.id, { ...await datos(tx, o), updated_by: c.usuario.id })
    await anotar(tx, c, texto(o, o.nacional), BITACORA, ['OrdenCompraNacional', o.nacional.id])
    return o
  })
}
const documento = (guardar: Guardar, o: Orden, a: Archivo, campo: string) => adjuntar(guardar, a, `ordenes/${o.id}/trading`, campo)

/** Factura del fabricante a JCB: se registra antes de pasar la propiedad. */
export const facturaFabricante = (c: Contexto, id: number, numero: string, a: Archivo) => conArchivos((guardar) => avanzar(c, id, 'numero', (_, n) => n.propiedad_at && 'La mercadería ya es de JCB: la factura del fabricante no se cambia.',
  async (_, o) => ({ factura_fabricante_numero: numero, ...await documento(guardar, o, a, 'factura_fabricante') }), (_, n) => `Registró la factura del fabricante ${numero} en ${n.codigo}`))
/** Paso 3: la mercadería pasa a ser de JCB, pagada por completo y con la factura del fabricante. */
export const propiedad = (c: Contexto, id: number) => avanzar(c, id, 'paso', (o, n) => (n.propiedad_at ? 'La mercadería ya es de JCB.' : saldoFabricante(o) > 0 ? `Falta pagar al fabricante ${dolares(saldoFabricante(o))} (paso «Pago al proveedor»).`
  : !n.factura_fabricante_numero && 'Registra primero la factura del fabricante a JCB.'), async () => ({ propiedad_at: paraBase(), propiedad_por: c.usuario.id }), (o, n) => `La mercadería de ${o.codigo} pasó a ser de JCB (${n.codigo})`)
/** Paso 4: ingreso a inventario, cuando la mercadería ya se recibió en el almacén de JCB. */
export const inventario = (c: Contexto, id: number) => avanzar(c, id, 'paso', (o, n) => (n.inventario_at ? 'La mercadería ya ingresó al inventario.' : !n.propiedad_at ? 'Primero la mercadería debe pasar a ser de JCB.' : o.hito_actual < 5 && 'La mercadería aún no se recibió en el almacén de JCB.'),
  async () => ({ inventario_at: paraBase(), inventario_por: c.usuario.id }), (o, n) => `Ingresó a inventario la mercadería de ${o.codigo} como propia de JCB (${n.codigo})`)
/** Paso 5: factura de exportación de JCB al comprador, emitida en el facturador de JCB (P-52). */
export async function facturaExportacion(c: Contexto, id: number, numero: string, a: Archivo): Promise<void> {
  const o = await conArchivos((guardar) => avanzar(c, id, 'paso', (_, n) => (n.factura_exportacion_at ? `La factura de exportación ${n.factura_exportacion_numero} ya está registrada.` : !n.inventario_at && 'Primero registra el ingreso a inventario.'),
    async (_, x) => ({ factura_exportacion_numero: numero, factura_exportacion_at: paraBase(), factura_exportacion_por: c.usuario.id, ...await documento(guardar, x, a, 'factura_exportacion') }), (x, n) => `Registró la factura de exportación ${numero} de ${x.codigo} (${n.codigo})`))
  await avisarModulo('pagos_fabricante', `${o.codigo}: cadena de trading completa (factura ${numero})`, '/trading')
}
