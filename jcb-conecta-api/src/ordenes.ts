import type { FastifyRequest } from 'fastify'
import { ajustes, type Ajustes } from './ajustes.ts'
import { avisarEmpresa, avisarModulo } from './avisos.ts'
import { actualizar, base, transaccion, type Base, type Fila } from './base.ts'
import { anotar } from './bitacora.ts'
import { imagenDe } from './catalogo.ts'
import { aMonto, centavos, cociente, dolares, porciento, sumar } from './dinero.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { dia, diasEntre, hoy, paraBase } from './fechas.ts'
import { puede } from './permisos.ts'
import type { Contexto } from './ruta.ts'
import { esAdministrador, type Usuario } from './usuario.ts'

/**
 * Órdenes: quién las ve, sus datos relacionados y sus reglas de dinero. Los montos se calculan en centavos enteros.
 * Etapas: 0 = Pendiente de anticipo; 1 a 6 = hitos TRADE PROTECT.
 */
export const ETAPAS = ['Pendiente de anticipo', 'Anticipo confirmado', 'Producción iniciada', 'Control de calidad', 'Despachado desde Gamarra', 'Recibido en JCB', 'Entregado al comprador']
export const MODALIDADES: Record<string, string> = { A: 'A · Intermediación', B: 'B · Trading' }
export const LOGISTICA = ['Pendiente de anticipo', 'En fabricante', 'En fabricante', 'En fabricante', 'En tránsito a almacén JCB', 'Recibido en JCB · listo para envío', 'Entregado al comprador']
export const CASO_EN_CURSO = ['Abierto', 'En análisis']
const ANTICIPO_VALIDO = ['Confirmado', 'Comprometido', 'Aplicado']
export const ANTICIPO_POR_VINCULAR = ['Pendiente', 'En verificación', 'Confirmado']

/** Orden con sus relaciones. Las que no se pidieron quedan sin definir y usarlas da error. */
export interface Orden extends Fila { id: number; codigo: string; hito_actual: number; cantidad: number; hitos: Fila[]; casos: Fila[]; anticipo?: Fila; nacional?: Fila; recepcion?: Fila; terminos?: Fila[]; pagos?: Fila[]; ajustes?: Fila[]; solicitudes?: Fila[]; movimientos?: Fila[]; evidencias?: Fila[] }
export type Parte = 'comprador' | 'fabricante' | null

const HIJOS = {
  hitos: ['orden_hitos', 'numero', false], casos: ['casos', 'id', true], terminos: ['orden_terminos', 'id', false], evidencias: ['orden_evidencias', 'id', true], pagos: ['pagos_fabricante', 'fecha, id', true],
  ajustes: ['ajustes_fabricante', 'id', true], solicitudes: ['solicitudes_pago_fabricante', 'id', true], movimientos: ['almacen_movimientos', 'id', true],
} as const
const UNICOS = { anticipo: 'anticipos', recepcion: 'recepciones', calificacion: 'calificaciones', nacional: 'ordenes_compra_nacionales', envio: 'envios' } as const
export type Relacion = keyof typeof HIJOS | keyof typeof UNICOS

/** Agrega a cada orden las relaciones pedidas, con una sola consulta por relación. */
export async function cargar<T extends Fila>(tx: Base, ordenes: T[], relaciones: Relacion[]): Promise<T[]> {
  const ids = ordenes.map((o) => o.id)
  const porId = new Map(ordenes.map((o) => [o.id, o as Fila]))
  await Promise.all(relaciones.map(async (nombre) => {
    if (nombre in UNICOS) {
      for (const f of await tx.filas(`SELECT * FROM ${UNICOS[nombre as keyof typeof UNICOS]} WHERE orden_id = ANY($1) AND deleted_at IS NULL ORDER BY id DESC`, [ids])) porId.get(f.orden_id)![nombre] = f
      return
    }
    const [tabla, orden, borrable] = HIJOS[nombre as keyof typeof HIJOS]
    for (const o of ordenes) (o as Fila)[nombre] = []
    for (const f of await tx.filas(`SELECT * FROM ${tabla} WHERE orden_id = ANY($1)${borrable ? ' AND deleted_at IS NULL' : ''} ORDER BY ${orden}`, [ids])) porId.get(f.orden_id)![nombre].push(f)
  }))
  return ordenes
}

const SIEMPRE: Relacion[] = ['hitos', 'casos', 'anticipo']
/**
 * Órdenes con lo que usa toda la plataforma: partes, producto, foto, hitos, casos y anticipo. La condición sale del código. Las listas por
 * páginas piden menos en `siempre` y completan con `cargar` solo las filas que muestran.
 */
export async function ordenes(tx: Base, condicion: string, valores: unknown[] = [], mas: Relacion[] = [], orden = 'o.id DESC', siempre: Relacion[] = SIEMPRE): Promise<Orden[]> {
  const filas = await tx.filas<Orden>(`SELECT o.*, c.razon_social AS comprador, c.ciudad, f.razon_social AS fabricante, f.rubro, p.nombre AS producto, q.codigo AS cotizacion,
      (SELECT i.id FROM producto_imagenes i WHERE i.producto_id = p.id AND i.deleted_at IS NULL ORDER BY i.orden, i.id LIMIT 1) AS imagen_id
    FROM ordenes o JOIN compradores c ON c.id = o.comprador_id JOIN fabricantes f ON f.id = o.fabricante_id JOIN productos p ON p.id = o.producto_id JOIN cotizaciones q ON q.id = o.cotizacion_id
    WHERE o.deleted_at IS NULL AND ${condicion} ORDER BY ${orden}`, valores)
  return cargar(tx, filas, [...siempre, ...mas])
}
/**
 * Lo justo para listar, filtrar y calcular el riesgo de muchas órdenes (E78): de los hitos trae solo el siguiente y la entrega, y de los
 * casos, los que siguen en curso. Quien necesite el resto lo completa con `cargar` en las filas que muestra.
 */
export async function ordenesLivianas(condicion: string, orden = 'o.id DESC'): Promise<Orden[]> {
  const [lista, hitos, casos] = await Promise.all([base.filas<Orden>(`SELECT o.id, o.codigo, o.created_at, o.comprador_id, o.fabricante_id, o.producto_id, o.cantidad, o.total_comprador, o.valor_mercaderia, o.modalidad, o.hito_actual, o.cancelada_at,
      c.razon_social AS comprador, f.razon_social AS fabricante, p.nombre AS producto, (SELECT i.id FROM producto_imagenes i WHERE i.producto_id = p.id AND i.deleted_at IS NULL ORDER BY i.orden, i.id LIMIT 1) AS imagen_id
    FROM ordenes o JOIN compradores c ON c.id = o.comprador_id JOIN fabricantes f ON f.id = o.fabricante_id JOIN productos p ON p.id = o.producto_id WHERE o.deleted_at IS NULL AND ${condicion} ORDER BY ${orden}`),
  base.filas(`SELECT h.orden_id, h.numero, h.fecha_plan FROM orden_hitos h JOIN ordenes o ON o.id = h.orden_id WHERE o.deleted_at IS NULL AND ${condicion} AND h.numero IN (6, o.hito_actual + 1)`),
  base.filas(`SELECT k.orden_id, k.estado FROM casos k JOIN ordenes o ON o.id = k.orden_id WHERE o.deleted_at IS NULL AND ${condicion} AND k.deleted_at IS NULL AND k.estado = ANY($1)`, [CASO_EN_CURSO])])
  const porId = new Map(lista.map((o) => [o.id, Object.assign(o, { hitos: [], casos: [] }) as Orden]))
  for (const h of hitos) porId.get(h.orden_id)?.hitos.push(h)
  for (const k of casos) porId.get(k.orden_id)?.casos.push(k)
  return lista
}
/** La misma orden, bloqueada: nadie más la cambia hasta terminar la transacción. */
export async function bloquearOrden(tx: Base, id: number, mas: Relacion[] = []): Promise<Orden> {
  await tx.una('SELECT id FROM ordenes WHERE id = $1 FOR UPDATE', [id])
  return (await ordenes(tx, 'o.id = $1', [id], mas))[0]!
}

// --- Quién ve cada orden ----------------------------------------------------------------------------------------

export const parteDe = (u: Usuario): Parte => u.empresa?.tipo ?? null
/** Módulos internos que ven todas las órdenes. */
const INTERNOS = ['ordenes', 'advance', 'recepcion', 'planificacion', 'almacen', 'envios', 'pagos_fabricante', 'trading']
/** Condición de las órdenes que la persona puede ver: las de su empresa, o todas si es de JCB. El id nunca viene de la pantalla. */
export function visibles(u: Usuario): string {
  if (u.empresa) return `o.${u.empresa.tipo}_id = ${Number(u.empresa.id)}`
  return INTERNOS.some((m) => puede(u, m)) ? 'true' : 'false'
}
/** La orden, si la persona puede verla; 404 si no existe o es de otra empresa. */
export async function propia({ usuario }: Contexto, id: number, mas: Relacion[] = [], tx: Base = base): Promise<Orden> {
  const [o] = await ordenes(tx, `o.id = $1 AND ${visibles(usuario)}`, [id], mas)
  if (!o) throw new ErrorApi(404, 'La orden no existe.')
  return o
}

// --- Estado -----------------------------------------------------------------------------------------------------

export const etapa = (o: Fila): string => (o.cancelada_at ? 'Cancelada' : ETAPAS[o.hito_actual] ?? ETAPAS[0]!)
export const enCurso = (c: Fila) => CASO_EN_CURSO.includes(c.estado)
export const cancelacionEnCurso = (o: Orden) => o.casos.some((k) => k.tipo === 'Cancelación' && enCurso(k))
export const hitoDe = (o: Orden, n: number) => o.hitos.find((h) => h.numero === n)
export const entregaPrometida = (o: Orden): string | null => hitoDe(o, 6)?.fecha_plan ?? null
/** P-58: una orden cancelada no admite más cambios. */
export function exigirVigente(o: Fila, campo: string): void {
  if (o.cancelada_at) throw errorValidacion({ [campo]: 'La orden está cancelada.' })
}

/**
 * Riesgo de una orden (regla única): Cancelada · Entregada · Reclamo en curso · Pendiente de anticipo (no es atraso del fabricante) ·
 * Atrasada (más de N días sobre la fecha plan del siguiente hito; N = riesgo_dias_atraso) · Riesgo (1 a N días) · En plazo.
 */
export function riesgo(o: Orden, a: Ajustes) {
  if (o.cancelada_at) return { tipo: 'cancelada', etiqueta: 'Cancelada', dias: 0 }
  if (o.hito_actual >= 6) return { tipo: 'entregada', etiqueta: 'Entregada', dias: 0 }
  if (o.casos.some(enCurso)) return { tipo: 'reclamo', etiqueta: 'Reclamo en curso', dias: 0 }
  if (o.hito_actual === 0) return { tipo: 'anticipo', etiqueta: 'Pendiente de anticipo', dias: 0 }
  const siguiente = hitoDe(o, o.hito_actual + 1)
  const dias = siguiente ? diasEntre(siguiente.fecha_plan, hoy()) : 0
  if (dias > a.numero('riesgo_dias_atraso', 3)) return { tipo: 'atrasada', etiqueta: `Atrasada ${dias} d`, dias }
  return dias >= 1 ? { tipo: 'riesgo', etiqueta: `Riesgo ${dias} d`, dias } : { tipo: 'en_plazo', etiqueta: 'En plazo', dias }
}

/** Fila de la lista de órdenes: el comprador y JCB ven lo que paga el comprador; el fabricante, el valor de su mercadería (P-34). */
export const filaOrden = (r: FastifyRequest, o: Orden, parte: Parte, a: Ajustes) => ({ ...datosOrden(o, parte, a), imagen: imagenDe(r, o.imagen_id) })
/** Lo mismo sin la foto, que lleva un enlace firmado: sirve para filtrar y contar. */
export const datosOrden = (o: Orden, parte: Parte, a: Ajustes) => ({
  id: o.id, codigo: o.codigo, fecha: o.created_at, comprador: o.comprador, comprador_id: o.comprador_id, fabricante: o.fabricante, fabricante_id: o.fabricante_id, producto: o.producto, producto_id: o.producto_id,
  cantidad: o.cantidad, total: Number(parte === 'fabricante' ? o.valor_mercaderia : o.total_comprador), modalidad: o.modalidad, hito: o.hito_actual, etapa: etapa(o), entrega_prometida: entregaPrometida(o),
  riesgo: riesgo(o, a), casos_en_curso: o.casos.filter(enCurso).length, cancelada: Boolean(o.cancelada_at),
})
/** Indicadores de órdenes (regla 5): una sola regla para el panel, los reportes y la lista. Las canceladas no cuentan (P-58). */
export function indicadoresOrdenes(todas: Orden[], a: Ajustes, campo: 'total_comprador' | 'valor_mercaderia' = 'total_comprador') {
  const vigentes = todas.filter((o) => !o.cancelada_at)
  const activas = vigentes.filter((o) => o.hito_actual < 6)
  return { valor_en_curso: aMonto(sumar(activas, (o) => o[campo])), activas: activas.length, atrasadas: activas.filter((o) => riesgo(o, a).tipo === 'atrasada').length, entregadas: vigentes.length - activas.length,
    con_reclamo: vigentes.filter((o) => o.casos.some(enCurso)).length }
}

// --- Dinero (en centavos) ---------------------------------------------------------------------------------------

/** Montos según la modalidad (P-02): el comprador paga la mercadería más la comisión (A) o el margen (B) de JCB; JCB paga la mercadería al fabricante. */
export function montosOrden(cantidad: number, precio: number, porcentaje: string) {
  const valor = cantidad * precio
  const jcb = porciento(valor, porcentaje)
  return { valor_mercaderia: valor, monto_jcb: jcb, total_comprador: valor + jcb }
}
/** Precio por unidad sin impuesto, congelado con la orden (regla 7, P-03). */
export const precioUnitario = (o: Fila): number => (o.cantidad > 0 ? centavos(cociente(centavos(o.valor_mercaderia), o.cantidad * 100, 2)) : 0)
/** E60: dinero del comprador que JCB recibió y conserva. Uno aplicado sigue contando después de cerrarlo; uno devuelto, no. */
export const anticipoRecibido = (a: Fila | undefined): boolean => Boolean(a) && (ANTICIPO_VALIDO.includes(a!.estado) || (a!.estado === 'Cerrado' && a!.orden_id !== null && a!.monto_reembolsado === null))
/** Porcentaje de anticipo que pide la condición de pago (P-06). */
export const porcentajeAnticipo = (o: Fila) => Number(/^(\d+)\s*%/.exec(o.condicion_pago ?? '')?.[1] ?? 100)
export const anticipoSugerido = (o: Fila) => porciento(centavos(o.total_comprador), porcentajeAnticipo(o))
export const anticipoDe = (o: Orden) => (anticipoRecibido(o.anticipo) ? centavos(o.anticipo!.monto) : 0)
/** Saldo contra despacho: el recibido o, si aún no se paga, el total menos el anticipo realmente pagado (E55). Sin negativos. */
export const montoSaldo = (o: Orden) => (o.saldo_pagado_at ? centavos(o.saldo_monto) : Math.max(0, centavos(o.total_comprador) - (anticipoDe(o) || anticipoSugerido(o))))
/** D-34: hay un pago del saldo registrado que otra persona debe confirmar. */
export const saldoPorConfirmar = (o: Fila) => Boolean(o.saldo_registrado_at) && !o.saldo_pagado_at
/** Lo que el comprador ya pagó: anticipo confirmado más el saldo confirmado. */
export const cobrado = (o: Orden) => anticipoDe(o) + (o.saldo_pagado_at ? centavos(o.saldo_monto) : 0)
export const pendienteComprador = (o: Orden) => Math.max(0, centavos(o.total_comprador) - cobrado(o))
/** E57: la mercadería no sale de JCB ni se entrega con saldo pendiente. */
export function exigirSaldoPagado(o: Orden, campo: string): void {
  if (pendienteComprador(o) <= 0) return
  throw errorValidacion({ [campo]: saldoPorConfirmar(o) ? `El pago del saldo de ${o.codigo} está por confirmar en ADVANCE CONTROL. Confírmalo antes de continuar.`
    : `La orden ${o.codigo} tiene un saldo pendiente de ${dolares(pendienteComprador(o))}. Registra su pago antes de continuar.` })
}
export const pagadoFabricante = (o: Orden) => sumar(o.pagos!, (p) => p.monto)
export const ajustesAprobados = (o: Orden) => sumar(o.ajustes!.filter((a) => a.estado === 'Aprobado'), (a) => a.monto)
/** Lo que se le debe al fabricante en total: valor de la mercadería más o menos los ajustes aprobados (P-51). */
export const totalFabricante = (o: Orden) => centavos(o.valor_mercaderia) + ajustesAprobados(o)
/** Lo que JCB aún debe pagarle. Una orden cancelada no tiene saldo: se paga solo lo ya entregado (P-58). */
export const saldoFabricante = (o: Orden) => (o.cancelada_at ? 0 : Math.max(0, totalFabricante(o) - pagadoFabricante(o)))
export const SOLICITUD_PENDIENTE = ['Solicitado', 'Aprobado']
export const comprometido = (o: Orden) => sumar(o.solicitudes!.filter((s) => SOLICITUD_PENDIENTE.includes(s.estado)), (s) => s.monto)
/** E53: lo que JCB puede pagar hoy al fabricante, sin pasar de lo que el comprador ya pagó. */
export const pagable = (o: Orden) => Math.max(0, Math.min(saldoFabricante(o), cobrado(o) - pagadoFabricante(o)))
export const disponible = (o: Orden) => Math.max(0, pagable(o) - comprometido(o))
/** E54: por qué todavía no se le paga al fabricante (null si se puede). */
export const motivoNoPagable = (o: Orden): string | null => (o.hito_actual < 1 ? 'Se paga al fabricante desde «Anticipo confirmado».'
  : o.terminos!.length !== 2 ? 'Se paga al fabricante cuando él y el comprador aceptaron los términos de la orden.'
    : o.modalidad === 'B' && !o.nacional ? 'En modalidad B, emite primero la orden de compra nacional al fabricante.' : null)
/** Unidades en almacén: solo cuentan los movimientos aplicados (regla 4.4). */
export const efecto = (m: Fila): number => (m.estado === 'Aplicado' ? m.signo * m.cantidad : 0)
export const saldoAlmacen = (o: Orden) => o.movimientos!.reduce((t, m) => t + efecto(m), 0)

/** D-34: por qué esta persona no puede registrar o confirmar el saldo (null si puede). Mismas reglas que un anticipo (D-31). */
export function motivoNoPuedeSaldo(o: Fila, accion: 'registrar' | 'confirmar', u: Usuario): string | null {
  if (esAdministrador(u)) return null
  const aprueba = puede(u, 'advance', 'aprobar')
  if (!puede(u, 'advance', 'editar')) return 'Tu nivel en ADVANCE CONTROL es solo de consulta.'
  if (accion === 'registrar') return aprueba ? 'El pago del saldo lo registra Finanzas; tú lo confirmas después.' : null
  if (!aprueba) return 'Confirmar o devolver el pago del saldo requiere el nivel «Aprobar» en ADVANCE CONTROL.'
  return o.saldo_registrado_por === u.id ? 'Registraste este pago: debe confirmarlo otra persona.' : null
}

/** E56: un número de operación se usa una sola vez, sin importar mayúsculas, espacios ni signos. «Op. 123-45» y «OP12345» son la misma. */
export const claveOperacion = (v: string) => v.normalize('NFD').replace(/ß/g, 'ss').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 120)
/**
 * Pagos que recibe JCB: anticipos, saldos y cobros de membresía o publicidad (E71). Se llama después de bloquear la secuencia «AN». No dice
 * de quién es el otro pago. Un anticipo observado y un cobro rechazado o anulado liberan su número.
 */
export async function exigirOperacionNueva(tx: Base, referencia: string): Promise<string> {
  const clave = claveOperacion(referencia)
  if (!clave) throw errorValidacion({ referencia: 'Escribe el número de operación del comprobante.' })
  if (await tx.una(`SELECT 1 FROM anticipos WHERE referencia_clave = $1 AND estado <> 'Observado' AND deleted_at IS NULL UNION ALL SELECT 1 FROM ordenes WHERE saldo_referencia_clave = $1 AND deleted_at IS NULL
    UNION ALL SELECT 1 FROM cobros WHERE referencia_clave = $1 AND estado IN ('Pendiente', 'Aprobado') AND deleted_at IS NULL LIMIT 1`, [clave])) {
    throw errorValidacion({ referencia: 'Ese número de operación ya se registró. Revisa el comprobante; si es otro pago, comunícate con JCB.' })
  }
  return clave
}

// --- Hitos ------------------------------------------------------------------------------------------------------

/** Marca un hito. Al llegar a «Entregado al comprador», el anticipo comprometido pasa a «Aplicado» (regla 6, P-07). */
export async function marcarHito(tx: Base, c: Contexto, o: Orden, numero: number): Promise<void> {
  const ahora = paraBase()
  await tx.ejecutar('UPDATE orden_hitos SET fecha_real = $3, registrado_por = $4, updated_at = $3 WHERE orden_id = $1 AND numero = $2', [o.id, numero, ahora, c.usuario.id])
  await actualizar(tx, 'ordenes', o.id, { hito_actual: numero, updated_by: c.usuario.id })
  if (numero === 6) await tx.ejecutar("UPDATE anticipos SET estado = 'Aplicado', updated_at = $2, updated_by = $3 WHERE orden_id = $1 AND estado = 'Comprometido' AND deleted_at IS NULL", [o.id, ahora, c.usuario.id])
  await anotar(tx, c, `Hito «${ETAPAS[numero]}» en ${o.codigo}`, 'TRADE PROTECT', ['Orden', o.id])
}
export async function avisarHito(c: Contexto, o: Orden, numero: number): Promise<void> {
  const texto = `${o.codigo}: ${ETAPAS[numero]}`
  await avisarEmpresa({ tipo: 'comprador', id: o.comprador_id }, 'avance_orden', texto, `/mis-ordenes/${o.id}`)
  if (parteDe(c.usuario) !== 'fabricante') await avisarEmpresa({ tipo: 'fabricante', id: o.fabricante_id }, 'avance_orden', texto, `/mis-ordenes/${o.id}`)
  await avisarModulo('ordenes', `${o.codigo} avanzó: ${ETAPAS[numero]}`, `/ordenes/${o.id}`)
}
/**
 * Registra el siguiente hito. El 1 se registra al vincular el anticipo; el 5, con la recepción (P-18), y el 6, con la entrega del envío (P-20).
 * Los hitos 2 a 4 los reporta el fabricante (o JCB) y el 2 exige los términos de ambas partes (P-19).
 */
export async function avanzarHito(c: Contexto, id: number, numero: number): Promise<void> {
  const o = await transaccion(async (tx) => {
    const orden = await bloquearOrden(tx, id, ['terminos'])
    if (numero !== orden.hito_actual + 1) throw errorValidacion({ numero: `Los hitos se registran en orden: el siguiente es «${ETAPAS[orden.hito_actual + 1] ?? '—'}».` })
    const parte = parteDe(c.usuario)
    const error = orden.cancelada_at ? 'La orden está cancelada.'
      // E84: si avanzara, la orden llegaría a «Despachado» y ya no se podría cancelar.
      : parte === 'fabricante' && cancelacionEnCurso(orden) ? 'El comprador pidió cancelar esta orden: no se registran hitos hasta que JCB resuelva la solicitud.'
      : numero === 1 ? 'Este hito se registra al vincular el anticipo en ADVANCE CONTROL.'
        : numero === 5 ? 'Este hito se registra al registrar la recepción en «Recepción e inspección».'
          : numero === 6 ? 'La entrega se registra con la fecha de entrega de la ficha de envío, en «Embalaje y envío» (P-20).'
            : parte === 'comprador' ? 'Este hito lo reporta el fabricante.'
              : parte === null && !puede(c.usuario, 'ordenes') ? 'No tienes permiso para registrar hitos.'
                : numero === 2 && orden.terminos!.length !== 2 ? 'La producción no se inicia hasta que el comprador y el fabricante acepten los términos.' : null
    if (error) throw errorValidacion({ numero: error })
    await marcarHito(tx, c, orden, numero)
    return orden
  })
  await avisarHito(c, o, numero)
}
/** Hito 6: lo registra la ficha de envío con su fecha de entrega (P-20). Se llama dentro de su transacción; luego, avisarHito. */
export async function entregar(tx: Base, c: Contexto, o: Orden): Promise<void> {
  if (o.hito_actual !== 5) throw errorValidacion({ fecha_entrega: 'Solo se entrega una orden recibida en JCB.' })
  exigirSaldoPagado(o, 'fecha_entrega')
  await marcarHito(tx, c, o, 6)
}

/** Fechas planificadas de los hitos: desfases sobre un plazo de 24 días, escalados con el plazo de la orden. */
export const planHitos = (plazo: number | null): [numero: number, dias: number][] =>
  [[1, 0], [2, 3], [3, 10], [4, 14], [5, 17], [6, 24]].map(([n, d]) => [n!, Math.round((d! * (plazo || 24)) / 24) + 2])
export const horasIncidencia = async (o: Fila, a?: Ajustes) => Math.trunc(o.horas_incidencia ?? (a ?? await ajustes()).numero('incidencia_horas', 72))
export const fechaReal = (o: Orden, n: number): string | null => { const f = hitoDe(o, n)?.fecha_real; return f ? dia(f) : null }

/** Capacidad del fabricante: unidades en producción (etapas 1 a 4) frente a la capacidad mensual de su plan. */
export function capacidad(lista: Orden[], mensual: number | null, a: Ajustes) {
  const enProduccion = lista.filter((o) => o.hito_actual >= 1 && o.hito_actual <= 4).reduce((t, o) => t + o.cantidad, 0)
  const uso = mensual ? Math.round((enProduccion / mensual) * 100) : null
  return { en_produccion: enProduccion, capacidad: mensual, uso, nivel: uso === null ? null : uso > a.numero('capacidad_umbral_alto', 85) ? 'alto' : uso > a.numero('capacidad_umbral_medio', 60) ? 'medio' : 'normal' }
}
