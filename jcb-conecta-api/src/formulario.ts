import { createWriteStream } from 'node:fs'
import { mkdtemp, open, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import type { FastifyRequest } from 'fastify'
import { ErrorApi } from './errores.ts'

/** Archivo recibido. El tipo sale de su contenido, nunca del que declara quien lo envía (E29). */
export class Archivo {
  readonly temporal: string
  readonly nombre: string
  readonly tamano: number
  readonly mime: string
  constructor(temporal: string, nombre: string, tamano: number, mime: string) {
    this.temporal = temporal; this.nombre = nombre; this.tamano = tamano; this.mime = mime
  }
  get extension(): string { return EXTENSIONES[this.mime] ?? 'bin' }
}
export const EXTENSIONES: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/webm': 'webm' }

const MP4 = /^(isom|iso[2-9a-c]|mp4[12]|avc1|dash|MSNV|mmp4|M4VH|M4VP|f4v )/
export async function tipoReal(ruta: string): Promise<string> {
  const f = await open(ruta)
  try {
    const b = Buffer.alloc(4096)
    const { bytesRead } = await f.read(b, 0, b.length, 0)
    const t = b.toString('latin1', 0, bytesRead)
    if (t.startsWith('%PDF-')) return 'application/pdf'
    if (t.startsWith('\xff\xd8\xff')) return 'image/jpeg'
    if (t.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png'
    if (t.startsWith('RIFF') && t.slice(8, 12) === 'WEBP') return 'image/webp'
    if (/^GIF8[79]a/.test(t)) return 'image/gif'
    if (t.slice(4, 8) === 'ftyp' && MP4.test(t.slice(8, 12))) return 'video/mp4'
    if (t.startsWith('\x1a\x45\xdf\xa3') && t.includes('webm')) return 'video/webm'
    return 'application/octet-stream'
  } finally { await f.close() }
}

const MB = 1024 * 1024
/** E79: los textos quedan en memoria, así que tienen su propio tope, el mismo de una solicitud sin archivos. */
const TEXTOS_MAXIMO = MB
const PROHIBIDAS = ['__proto__', 'constructor', 'prototype']
type Nodo = { [k: string]: unknown }

/** Guarda «variantes[0][color]» o «imagenes[]» en su lugar, como lo hace PHP. */
function poner(raiz: Nodo, clave: string, valor: unknown): void {
  const m = /^([^[\]]{1,80})((?:\[[^[\]]{0,80}\]){0,4})$/.exec(clave)
  if (!m) return
  const partes = [m[1]!, ...[...m[2]!.matchAll(/\[([^\]]*)\]/g)].map((x) => x[1]!)]
  if (partes.some((p) => PROHIBIDAS.includes(p))) return
  let en = raiz
  partes.forEach((p, i) => {
    const k = p === '' ? String(Object.keys(en).length) : p
    if (i === partes.length - 1) { en[k] = valor; return }
    if (!en[k] || typeof en[k] !== 'object' || en[k] instanceof Archivo) en[k] = {}
    en = en[k] as Nodo
  })
}
/** Un grupo con posiciones 0, 1, 2… es una lista. */
function conListas(v: unknown): unknown {
  if (!v || typeof v !== 'object' || v instanceof Archivo) return v
  const e = Object.entries(v).map(([k, x]) => [k, conListas(x)] as const)
  return e.length && e.every(([k], i) => k === String(i)) ? e.map(([, x]) => x) : Object.fromEntries(e)
}

/**
 * Lee un formulario con archivos y se lo entrega a la acción. Los archivos esperan en una carpeta temporal que siempre
 * se borra al terminar. También acepta JSON, para las llamadas sin archivos.
 */
export async function conFormulario<T>(r: FastifyRequest, limite: { archivoMb: number; totalMb: number }, hacer: (cuerpo: unknown) => Promise<T>): Promise<T> {
  if (!r.isMultipart()) return hacer(r.body)
  const grande = () => new ErrorApi(413, 'El archivo es demasiado grande.')
  if (Number(r.headers['content-length'] ?? 0) > limite.totalMb * MB) throw grande()
  const carpeta = await mkdtemp(join(tmpdir(), 'conecta-'))
  try {
    const datos: Nodo = {}
    let n = 0
    let total = 0
    let textos = 0
    for await (const p of r.parts({ limits: { fileSize: limite.archivoMb * MB + 1, files: 20, fields: 1500, fieldSize: 64 * 1024, parts: 1600 }, throwFileSizeLimit: false } as Parameters<typeof r.parts>[0])) {
      if (p.type === 'field') {
        textos += p.fieldname.length + Buffer.byteLength(String(p.value ?? ''))
        if (textos > TEXTOS_MAXIMO) throw new ErrorApi(413, 'El formulario tiene demasiado texto.')
        poner(datos, p.fieldname, p.value)
        continue
      }
      const temporal = join(carpeta, String(n++))
      p.file.on('data', (d: Buffer) => { total += d.length; if (total > limite.totalMb * MB) p.file.destroy(grande()) })
      const salida = createWriteStream(temporal)
      await pipeline(p.file, salida)
      if (p.filename) poner(datos, p.fieldname, new Archivo(temporal, p.filename, salida.bytesWritten, await tipoReal(temporal)))
    }
    return await hacer(conListas(datos))
  } finally {
    // E79: si se rechazó a medio leer, el resto se descarta al llegar. La librería lo seguiría guardando en memoria.
    if (!r.raw.readableEnded) { r.raw.unpipe(); r.raw.resume() }
    await rm(carpeta, { recursive: true, force: true })
  }
}
