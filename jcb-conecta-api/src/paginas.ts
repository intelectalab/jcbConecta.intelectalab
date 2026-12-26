import type { FastifyRequest } from 'fastify'
import type { Fila } from './base.ts'
import { errorValidacion } from './errores.ts'
import { desde, entero, entre, maximo, obligatorio, texto, uno, validar } from './validar.ts'

/**
 * Listas por páginas (E78, D-51). Con `?pagina=N` la API busca, filtra, ordena y cuenta sobre todos los registros y envía solo una página.
 * Sin ese parámetro cada lista responde completa, como siempre: así la usan la app móvil y las pantallas de cada empresa.
 *
 *   pagina, por_pagina (25)   buscar=texto   filtro_<clave>=valor   tarjeta=<clave>   orden=<clave>&dir=asc|desc
 *   ver=<clave>: además, esa fila aunque no esté en la página.   exportar=1: todas las filas que pasan los filtros, en una sola página
 *   (para Excel).
 *
 * Cada definición dice de dónde sale cada filtro, qué cuenta cada tarjeta y dónde se busca. Se aplica sobre filas livianas; los datos
 * caros (fotos, variantes, movimientos) los agrega cada ruta solo a las filas de la página.
 */
export interface Definicion<T> {
  filtros: Record<string, (f: T) => unknown>
  texto: (f: T) => unknown[]
  /** La tarjeta filtra con `prueba` y muestra cuántas filas son o, con `suma`, cuánto suman. */
  tarjetas?: Record<string, { prueba: (f: T) => boolean; suma?: (f: T) => number }>
  orden?: Record<string, (f: T) => string | number>
  /** Con `ver=<clave>` la respuesta trae además esa fila, esté o no en la página: es la que la persona tiene abierta. */
  clave?: (f: T) => string | number
}
export interface Pedido { pagina: number; porPagina: number; buscar: string; filtros: Record<string, string>; tarjeta: string | null; orden: string | null; dir: 1 | -1; exportar: boolean; ver: string | null }
export interface Resumen {
  pagina: number; paginas: number; por_pagina: number
  /** Filas que pasan todos los filtros, y las que hay sin ninguno. */
  total: number; sin_filtros: number
  conteos: Record<string, number>; opciones: Record<string, string[]>
}

export const POR_PAGINA = 25
const MAXIMO = 100
const comparador = new Intl.Collator('es')
/** Los valores llegan sin espacios en los extremos: se comparan igual. */
const comoTexto = (v: unknown) => String(v ?? '').trim()
const normalizar = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Lo que pide la pantalla, o null si quiere la lista completa. Un filtro, tarjeta u orden que la lista no tiene es un error, no se ignora. */
export async function paginaPedida<T>(r: FastifyRequest, d: Definicion<T>): Promise<Pedido | null> {
  const q = r.query as Fila
  if (q.pagina === undefined) return null
  const pedidos = Object.keys(q).filter((k) => k.startsWith('filtro_'))
  for (const k of pedidos) if (!Object.hasOwn(d.filtros, k.slice(7))) throw errorValidacion({ [k]: 'La lista no tiene ese filtro.' })
  const v = await validar(q, { pagina: [obligatorio, entero, desde(1)], por_pagina: [entero, entre(1, MAXIMO)], buscar: [texto, maximo(120)], tarjeta: [uno(Object.keys(d.tarjetas ?? {}))], orden: [uno(Object.keys(d.orden ?? {}))],
    dir: [uno(['asc', 'desc'])], exportar: [uno(['1'])], ver: [texto, maximo(200)], ...Object.fromEntries(pedidos.map((k) => [k, [texto, maximo(300)]])) })
  return { pagina: Number(v.pagina), porPagina: Number(v.por_pagina ?? POR_PAGINA), buscar: normalizar(v.buscar).trim(), filtros: Object.fromEntries(pedidos.filter((k) => v[k]).map((k) => [k.slice(7), String(v[k])])),
    tarjeta: v.tarjeta ?? null, orden: v.orden ?? null, dir: v.dir === 'desc' ? -1 : 1, exportar: Boolean(v.exportar), ver: d.clave ? v.ver ?? null : null }
}

/** Filas de la página y su resumen. Una página que ya no existe (se borró o cambió algo) lleva a la última. */
export function paginaDe<T>(p: Pedido, todas: T[], d: Definicion<T>): { filas: T[]; lista: Resumen; elegida: T | null } {
  const filtros = Object.entries(p.filtros)
  // Las tarjetas cuentan sobre lo que dejan los desplegables y la búsqueda, sin la tarjeta elegida.
  const base = todas.filter((f) => filtros.every(([k, v]) => comoTexto(d.filtros[k]!(f)) === v) && (!p.buscar || d.texto(f).some((t) => normalizar(t).includes(p.buscar))))
  const tarjetas = d.tarjetas ?? {}
  const conteos = Object.fromEntries(Object.entries(tarjetas).map(([k, t]) => {
    const suyas = base.filter(t.prueba)
    return [k, t.suma ? Math.round(suyas.reduce((s, f) => s + t.suma!(f), 0) * 100) / 100 : suyas.length]
  }))
  const elegidas = p.tarjeta ? base.filter(tarjetas[p.tarjeta]!.prueba) : base
  const valor = p.orden ? d.orden![p.orden]! : null
  if (valor) {
    const con = elegidas.map((f) => ({ f, v: valor(f) }))
    con.sort((a, b) => p.dir * (typeof a.v === 'number' && typeof b.v === 'number' ? a.v - b.v : comparador.compare(String(a.v), String(b.v))))
    con.forEach((x, i) => { elegidas[i] = x.f })
  }
  const total = elegidas.length
  const porPagina = p.exportar ? Math.max(1, total) : p.porPagina
  const paginas = Math.max(1, Math.ceil(total / porPagina))
  const pagina = p.exportar ? 1 : Math.min(p.pagina, paginas)
  const opciones = Object.fromEntries(Object.entries(d.filtros).map(([k, de]) => [k, [...new Set(todas.map((f) => comoTexto(de(f))).filter(Boolean))].sort(comparador.compare)]))
  return { filas: elegidas.slice((pagina - 1) * porPagina, pagina * porPagina), lista: { pagina, paginas, por_pagina: porPagina, total, sin_filtros: todas.length, conteos, opciones },
    elegida: p.ver === null ? null : todas.find((f) => String(d.clave!(f)) === p.ver) ?? null }
}
