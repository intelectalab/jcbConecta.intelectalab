import type { FastifyRequest } from 'fastify'
import { sitio } from './archivos.ts'
import { base, type Fila } from './base.ts'

/** Página de una lista con el mismo formato que Laravel. La consulta sale del código; aquí se le agregan el límite y el total. */
export async function paginar(r: FastifyRequest, porPagina: number, columnas: string, desde: string, orden: string, valores: unknown[]) {
  const pedida = String((r.query as Fila).page ?? '')
  const actual = /^\d{1,9}$/.test(pedida) && Number(pedida) > 0 ? Number(pedida) : 1
  const [data, n] = await Promise.all([base.filas(`SELECT ${columnas} ${desde} ORDER BY ${orden} LIMIT ${porPagina} OFFSET ${(actual - 1) * porPagina}`, valores), base.una(`SELECT count(*) AS n ${desde}`, valores)])
  const total: number = n!.n
  const ultima = Math.max(1, Math.ceil(total / porPagina))
  const path = sitio(r) + r.url.split('?')[0]
  const url = (p: number) => (p >= 1 && (p <= ultima || p < actual) ? `${path}?page=${p}` : null)
  const boton = (label: string, page: number) => ({ url: url(page), label, page: url(page) ? page : null, active: false })
  return {
    current_page: actual, data, first_page_url: url(1), from: data.length ? (actual - 1) * porPagina + 1 : null, last_page: ultima, last_page_url: url(ultima),
    links: [boton('&laquo; Anterior', actual - 1), ...ventana(actual, ultima).map((p) => (p === null ? { url: null, label: '...', active: false } : { ...boton(String(p), p), active: p === actual })), boton('Siguiente &raquo;', actual + 1)],
    next_page_url: url(actual + 1), path, per_page: porPagina, prev_page_url: url(actual - 1), to: data.length ? (actual - 1) * porPagina + data.length : null, total,
  }
}
const rango = (a: number, b: number) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i)
/** Números que se muestran; null es «...». */
function ventana(actual: number, ultima: number): (number | null)[] {
  if (ultima < 14) return rango(1, ultima)
  if (actual <= 7) return [...rango(1, 10), null, ultima - 1, ultima]
  if (actual > ultima - 7) return [1, 2, null, ...rango(ultima - 9, ultima)]
  return [1, 2, null, ...rango(actual - 3, actual + 3), null, ultima - 1, ultima]
}
