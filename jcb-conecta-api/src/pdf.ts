import { createRequire } from 'node:module'
import type { FastifyReply } from 'fastify'
import pdfmake from 'pdfmake'
import type { Content, TableCell } from 'pdfmake/interfaces.js'
import { disposicion } from './archivos.ts'
import { config } from './config.ts'
import { conZona } from './fechas.ts'

/** Piezas comunes de los documentos en PDF: hoja, encabezado con los datos de JCB, títulos, tablas y firmas. */
pdfmake.setFonts(createRequire(import.meta.url)('pdfmake/fonts/Roboto.js'))
// Los documentos se arman solo con texto propio: no se leen archivos ni direcciones externas.
pdfmake.setLocalAccessPolicy((ruta: string) => /[\\/]pdfmake[\\/]fonts[\\/]/.test(ruta))
pdfmake.setUrlAccessPolicy(() => false)

export type Celda = string | { text: Content; [k: string]: unknown }
const GRIS = '#6b7280'
const BORDE = '#d1d5db'
const ANCHO = 527
const linea = (color: string, grosor: number, ancho = ANCHO): Content => ({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: ancho, y2: 0, lineWidth: grosor, lineColor: color }] })

export const negrita = (text: string): Content => ({ text, bold: true })
export const tenue = (text: string): Content => ({ text, color: GRIS, margin: [0, 6, 0, 0] })
export const parrafo = (...text: Content[]): Content => ({ text: text as never, margin: [0, 4, 0, 6] })
export const seccion = (titulo: string, ancho = ANCHO): Content => ({ stack: [{ text: titulo.toUpperCase(), bold: true, fontSize: 9.5, color: '#374151' }, { ...(linea(BORDE, 0.7, ancho) as object), margin: [0, 3, 0, 0] } as Content], margin: [0, 13, 0, 5], headlineLevel: 1 })
/** Dos columnas con título. Las líneas vacías no se muestran. */
export const columnas = (...lados: [titulo: string, ...lineas: (Content | false | null | undefined | '')[]][]): Content => ({ columnGap: 14,
  columns: lados.map(([titulo, ...lineas]) => ({ width: '*', stack: [seccion(titulo, (ANCHO - 14) / 2), ...lineas.filter(Boolean) as Content[]] })) })

const marco = { hLineWidth: () => 0.7, vLineWidth: () => 0.7, hLineColor: () => BORDE, vLineColor: () => BORDE, paddingLeft: () => 5, paddingRight: () => 5, paddingTop: () => 4, paddingBottom: () => 4 }
const angosto = { ...marco, paddingTop: () => 2.5, paddingBottom: () => 2.5 }
/**
 * Tabla con encabezado (salvo que sus títulos estén vacíos), que se repite si pasa de hoja. Un título que termina en «#» es una columna de números.
 * El total ocupa las primeras columnas con su texto y termina con sus montos.
 */
export function tabla(titulos: string[], filas: Celda[][], total?: Celda[], anchos?: (string | number)[]): Content {
  const numerica = titulos.map((t) => t.endsWith('#'))
  const celda = (c: Celda, i: number, mas: object = {}): TableCell => ({ ...(typeof c === 'string' ? { text: c } : c), alignment: numerica[i] ? 'right' : 'left', ...mas } as TableCell)
  const encabezado = titulos.some(Boolean)
  const cuerpo: TableCell[][] = [...(encabezado ? [titulos.map((t, i) => celda(t.replace(/#$/, ''), i, { bold: true, fontSize: 8.5, fillColor: '#f3f4f6' }))] : []), ...filas.map((f) => f.map((c, i) => celda(c, i)))]
  if (total) {
    const juntas = titulos.length - total.length + 1
    cuerpo.push([celda(total[0]!, 0, { colSpan: juntas, bold: true, fillColor: '#f9fafb' }), ...Array<TableCell>(juntas - 1).fill({ text: '' }), ...total.slice(1).map((c, i) => celda(c, juntas + i, { bold: true, fillColor: '#f9fafb' }))])
  }
  return { table: { headerRows: encabezado ? 1 : 0, dontBreakRows: true, widths: anchos ?? titulos.map((_, i) => (numerica[i] ? 'auto' : '*')), body: cuerpo }, layout: marco }
}
/** Tabla con espacios para llenar a mano: cada fila lleva pares de rótulo y respuesta. */
export const llenar = (filas: Celda[][], alto = 24): Content => ({ margin: [0, 0, 0, 5], unbreakable: true, layout: alto < 24 ? angosto : marco, table: { widths: ['17%', '*', '17%', '*'], heights: alto - 8,
  body: filas.map((f) => f.flatMap((c, i): TableCell[] => (i % 2 ? [f.length === 2 ? { ...(typeof c === 'string' ? { text: c } : c), colSpan: 3 } as TableCell : c as TableCell, ...(f.length === 2 ? [{ text: '' }, { text: '' }] : [])]
    : [{ ...(typeof c === 'string' ? { text: c } : c), fillColor: '#f3f4f6', fontSize: 8.5, color: '#374151' } as TableCell]))) } })
export const recuadro = (alto: number): Content => ({ table: { widths: ['*'], heights: alto, body: [['']] }, layout: marco })
export const compromisos = (textos: Content[]): Content => ({ ol: textos.map((t) => ({ stack: [t], margin: [0, 0, 0, 6] }) as Content), margin: [0, 4, 0, 0] })
export const firmas = (izquierda: string, derecha: string, espacio = 48): Content => ({ margin: [0, espacio, 0, 0], unbreakable: true, columnGap: 40,
  columns: [izquierda, derecha].map((t) => ({ width: '*', stack: [linea(GRIS, 0.7, (ANCHO - 40) / 2), { text: t, alignment: 'center', margin: [0, 4, 0, 0] }] })) } as Content)

export interface Hoja { titulo: string; subtitulo: string; cuerpo: Content[]; pie?: string; /** Con fecha de emisión: los documentos de una operación. */ emitido?: boolean; tamano?: number }
const PIE = 'Documento generado por la plataforma JCB CONECTA. La operación está protegida por TRADE PROTECT: el anticipo se aplica a esta orden y se libera por hitos. Las comunicaciones entre las partes se realizan dentro de la plataforma.'

export async function crearPdf(h: Hoja): Promise<Buffer> {
  const { razon_social, ruc, direccion } = config.jcb
  const ahora = conZona(new Date().toISOString())
  const emitido = `Emitido el ${ahora.slice(0, 10).split('-').reverse().join('/')} ${ahora.slice(11, 16)}`
  return pdfmake.createPdf({
    pageSize: 'A4', pageMargins: [34, 30, 34, 40], info: { title: `${h.titulo} ${h.subtitulo}`.trim(), author: razon_social, creator: 'JCB CONECTA', producer: 'JCB CONECTA' }, language: 'es',
    defaultStyle: { font: 'Roboto', fontSize: h.tamano ?? 9.5, color: '#1f2937', lineHeight: 1.15 },
    footer: (pagina: number, paginas: number): Content => (paginas > 1 ? { text: `Página ${pagina} de ${paginas}`, alignment: 'right', fontSize: 8, color: GRIS, margin: [34, 12, 34, 0] } : ''),
    // Un título nunca queda solo al final de la hoja.
    pageBreakBefore: (nodo, funciones: any) => nodo.headlineLevel === 1 && (Array.isArray(funciones) ? funciones : funciones.getFollowingNodesOnPage()).length === 0,
    content: [
      { columns: [{ width: '*', stack: [{ text: h.titulo, fontSize: 17, bold: true }, h.subtitulo] }, { width: 'auto', alignment: 'right', stack: [negrita(razon_social), ...(ruc ? [`RUC ${ruc}`] : []), ...(direccion ? [direccion] : []), ...(h.emitido ? [{ text: emitido, color: GRIS }] : [])] }] },
      { ...(linea('#111827', 1.5) as object), margin: [0, 7, 0, 0] } as Content,
      ...h.cuerpo,
      { stack: [linea('#e5e7eb', 0.7), { text: h.pie ?? PIE, fontSize: 8, color: GRIS, margin: [0, 5, 0, 0] }], margin: [0, 24, 0, 0], unbreakable: true },
    ],
  }).getBuffer()
}
/** Entrega el PDF como descarga. */
export async function entregarPdf(respuesta: FastifyReply, nombre: string, h: Hoja): Promise<FastifyReply> {
  return enviarPdf(respuesta, nombre, await crearPdf(h))
}
const enviarPdf = (respuesta: FastifyReply, nombre: string, archivo: Buffer) =>
  respuesta.header('Content-Type', 'application/pdf').header('Content-Disposition', disposicion(`${nombre}.pdf`).replace(/^inline/, 'attachment')).send(archivo)
const fijos = new Map<string, Promise<Buffer>>()
/** E99: formatos públicos que no cambian: se arman una vez y se guardan en memoria. Un fallo no se guarda. */
export async function entregarFijo(respuesta: FastifyReply, nombre: string, h: Hoja): Promise<FastifyReply> {
  const archivo = fijos.get(nombre) ?? crearPdf(h)
  fijos.set(nombre, archivo)
  return enviarPdf(respuesta, nombre, await archivo.catch((e) => { fijos.delete(nombre); throw e }))
}
