import { randomUUID, createHmac, timingSafeEqual } from 'node:crypto'
import { copyFile, mkdir, rm, stat } from 'node:fs/promises'
import { dirname, resolve, sep } from 'node:path'
import enviar from '@fastify/send'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { config } from './config.ts'
import { ErrorApi } from './errores.ts'
import { Archivo } from './formulario.ts'
import type { Regla } from './validar.ts'

/** Límites aprobados: PDF hasta 10 MB, imágenes hasta 5 MB y videos hasta 100 MB. */
const KB_PDF = 10240
const KB_IMAGEN = 5120
const KB_VIDEO = 102400
const EJECUTABLES = /\.(php\d?|phtml|phar)$/i

const esArchivo: Regla = (v) => (v instanceof Archivo ? null : { clave: 'file' })
const tipos = (clave: string, mimes: string[], values: string): Regla => (v) => (v instanceof Archivo && mimes.includes(v.mime) && !EJECUTABLES.test(v.nombre) ? null : { clave, valores: { values } })
const pesa = (kb: number): Regla => (v) => (v instanceof Archivo && v.tamano > kb * 1024 ? { clave: 'max.file', valores: { max: kb } } : null)
const IMAGENES = ['image/jpeg', 'image/png', 'image/webp']

/** Documento: PDF o imagen (regla 8). */
export const reglasDocumento: Regla[] = [esArchivo, tipos('mimes', ['application/pdf', ...IMAGENES], 'pdf, jpg, jpeg, png, webp'), pesa(KB_PDF),
  (v) => (v instanceof Archivo && v.mime.startsWith('image/') && v.tamano > KB_IMAGEN * 1024 ? { texto: `Las imágenes no deben pesar más de ${KB_IMAGEN / 1024} MB.` } : null)]
export const reglasImagen: Regla[] = [(v) => (v instanceof Archivo && v.mime.startsWith('image/') ? null : { clave: 'image' }), tipos('mimes', IMAGENES, 'jpg, jpeg, png, webp'), pesa(KB_IMAGEN)]
/** Logo de la web (D-52): el navegador lo convierte a PNG antes de enviarlo. */
export const reglasLogo: Regla[] = [(v) => (v instanceof Archivo && v.mime === 'image/png' ? null : { texto: 'El logo debe ser una imagen PNG.' }), pesa(KB_IMAGEN)]
export const reglasVideo: Regla[] = [esArchivo, tipos('mimetypes', ['video/mp4', 'video/webm'], 'video/mp4, video/webm'), pesa(KB_VIDEO)]
const EVIDENCIA = [...IMAGENES, 'video/mp4', 'video/webm', 'application/pdf']
/** Fotos y videos como los del producto, y el informe en PDF. E34: cada tipo con su límite. */
export const reglasEvidencia: Regla[] = [esArchivo, tipos('mimetypes', EVIDENCIA, EVIDENCIA.join(', ')), pesa(KB_VIDEO), (v) => {
  const [quien, kb] = !(v instanceof Archivo) || v.mime.startsWith('video/') ? ['', Infinity] : v.mime === 'application/pdf' ? ['Los PDF', KB_PDF] : v.mime.startsWith('image/') ? ['Las imágenes', KB_IMAGEN] : ['', Infinity]
  return (v as Archivo).tamano > kb * 1024 ? { texto: `${quien} no deben pesar más de ${kb / 1024} MB.` } : null
}]
export const reglasPdf: Regla[] = [esArchivo, tipos('mimes', ['application/pdf'], 'pdf'), pesa(KB_PDF)]
/** Documento de exportación: PDF o imagen, hasta 20 MB. */
export const reglasExportacion: Regla[] = [esArchivo, tipos('mimes', ['application/pdf', 'image/jpeg', 'image/png'], 'pdf, jpg, jpeg, png'), pesa(20480)]

/** Tamaño máximo de cada formulario: por archivo y en total. */
export const FORMULARIO_DOCUMENTO = { archivoMb: 10, totalMb: 11 }
export const FORMULARIO_LOGO = { archivoMb: 5, totalMb: 6 }
export const FORMULARIO_EXPORTACION = { archivoMb: 20, totalMb: 21 }
export const FORMULARIO_REGISTRO = { archivoMb: 10, totalMb: 60 }
export const FORMULARIO_PRODUCTO = { archivoMb: 100, totalMb: 125 }

/** Dirección en el disco privado, el mismo que usa Laravel. Nunca sale de esa carpeta. */
function enDisco(ruta: string): string {
  const r = resolve(config.archivos, ruta)
  if (!r.startsWith(config.archivos + sep)) throw new ErrorApi(404, 'El archivo no está disponible.')
  return r
}

export type Guardar = (a: Archivo, carpeta: string) => Promise<string>
/** Copias hechas durante una acción: si la acción falla, se borran para no dejar archivos sueltos. */
export async function conArchivos<T>(hacer: (guardar: Guardar) => Promise<T>): Promise<T> {
  const nuevas: string[] = []
  try {
    return await hacer(async (a, carpeta) => {
      const ruta = `${carpeta}/${randomUUID()}.${a.extension}`
      const destino = enDisco(ruta)
      nuevas.push(destino)
      await mkdir(dirname(destino), { recursive: true })
      await copyFile(a.temporal, destino)
      return ruta
    })
  } catch (e) {
    await Promise.allSettled(nuevas.map((r) => rm(r, { force: true })))
    throw e
  }
}

/** Datos de un archivo adjunto a un registro: «comprobante_ruta», «comprobante_mime» y «comprobante_nombre». */
export async function adjuntar(guardar: Guardar, a: Archivo | undefined, carpeta: string, campo: string): Promise<Record<string, string>> {
  return a ? { [`${campo}_ruta`]: await guardar(a, carpeta), [`${campo}_mime`]: a.mime, [`${campo}_nombre`]: [...a.nombre].slice(0, 200).join('') } : {}
}

/** Entrega un archivo privado. Admite partes (Range), que los videos necesitan para adelantar. */
export async function entregar(r: FastifyRequest, respuesta: FastifyReply, ruta: string | null | undefined, mime: string | null, o: { nombre?: string; cache?: string } = {}): Promise<FastifyReply> {
  const completa = ruta ? enDisco(ruta) : ''
  if (!ruta || !(await stat(completa).then((s) => s.isFile(), () => false))) throw new ErrorApi(404, 'El archivo no está disponible.')
  const e = await enviar(r.raw, encodeURI(ruta).replaceAll('?', '%3F').replaceAll('#', '%23'), { root: config.archivos, cacheControl: false, contentType: false, dotfiles: 'deny', index: false })
  respuesta.code(e.statusCode).headers(e.headers)
  if (e.statusCode < 400) respuesta.header('Content-Type', mime || 'application/octet-stream')
  if (o.cache) respuesta.header('Cache-Control', o.cache)
  if (o.nombre !== undefined) respuesta.header('Content-Disposition', disposicion(o.nombre))
  return respuesta.send(e.stream)
}

/** E90: el nombre de un archivo puede llevar un teléfono o un correo. La contraparte ve uno neutro; quien lo subió y JCB, el original. */
export const nombreNeutro = (etiqueta: string, mime: string | null) => `${etiqueta}.${{ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm', 'application/pdf': 'pdf' }[mime ?? ''] ?? 'archivo'}`

/** E28: nombre válido aunque lleve tildes o caracteres especiales (RFC 6266). */
export function disposicion(original: string): string {
  const nombre = original.replace(/[/\\\r\n]/g, '-').trim() || 'archivo'
  const alterno = nombre.normalize('NFD').replace(/[^\x20-\x7E]|[%"]/g, '') || 'archivo'
  const simple = /^[\w!#$&'*.^`|~+-]+$/.test(alterno) ? alterno : `"${alterno.replaceAll('\\', '\\\\')}"`
  const completo = encodeURIComponent(nombre).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
  return `inline; filename=${simple}${alterno === nombre ? '' : `; filename*=utf-8''${completo}`}`
}

const firmar = (url: string) => createHmac('sha256', config.llaveTexto).update(url).digest('hex')
// Sin el puerto estándar, igual que Laravel.
export const sitio = (r: FastifyRequest) => `${r.protocol}://${r.host.replace(r.protocol === 'https' ? /:443$/ : /:80$/, '')}`

/** Enlace temporal de una foto o un video (60 minutos). Vale en los dos sistemas: es la misma firma de Laravel. */
export function enlaceFirmado(r: FastifyRequest, tipo: 'imagenes' | 'videos' | 'evidencias', id: number): string {
  const url = `${sitio(r)}/api/media/${tipo}/${id}?expires=${Math.floor(Date.now() / 1000) + 3600}`
  return `${url}&signature=${firmar(url)}`
}
export function exigirFirma(r: FastifyRequest): void {
  const [ruta, consulta = ''] = r.raw.url!.split('?')
  const partes = consulta.split('&')
  const recibida = Buffer.from(partes.find((p) => p.startsWith('signature='))?.slice(10) ?? '')
  const resto = partes.filter((p) => !p.startsWith('signature=')).join('&')
  const esperada = Buffer.from(firmar(sitio(r) + ruta + (resto ? `?${resto}` : '')))
  const vence = Number(new URLSearchParams(consulta).get('expires'))
  if (recibida.length !== esperada.length || !timingSafeEqual(recibida, esperada) || !(vence > Date.now() / 1000)) {
    throw new ErrorApi(403, 'El enlace del archivo venció. Actualiza la página para verlo.')
  }
}
