import { open, type FileHandle } from 'node:fs/promises'

/**
 * Q2: duración real de un video, en segundos hacia arriba, leída del archivo. Null si no la informa.
 * MP4: caja «mvhd». WebM: elemento «Duration».
 */
export async function duracionVideo(ruta: string, mime: string): Promise<number | null> {
  const f = await open(ruta)
  try {
    const { size } = await f.stat()
    const s = await (mime === 'video/webm' ? webm(f, size) : mp4(f, 0, size))
    return s && Number.isFinite(s) && s > 0 ? Math.ceil(Number(s.toFixed(6))) : null
  } catch {
    return null
  } finally {
    await f.close()
  }
}

/** E80: un archivo preparado puede anidar millones de cajas. Son topes para todo el archivo; un video real usa muy pocas. */
const LECTURAS = 5000
const NIVELES = 8

async function leer(f: FileHandle, desde: number, n: number): Promise<Buffer> {
  const b = Buffer.alloc(n)
  const { bytesRead } = await f.read(b, 0, n, desde)
  return b.subarray(0, bytesRead)
}

async function mp4(f: FileHandle, desde: number, fin: number): Promise<number | null> {
  let hasta = fin
  let nivel = 0
  for (let i = desde, vueltas = 0; i + 8 <= hasta && vueltas < LECTURAS; vueltas++) {
    const c = await leer(f, i, 16)
    let largo = c.readUInt32BE(0)
    const tipo = c.toString('latin1', 4, 8)
    const cabecera = largo === 1 ? 16 : 8
    if (largo === 1) largo = Number(c.readBigUInt64BE(8))
    if (largo === 0) largo = hasta - i
    if (largo < cabecera) return null
    if (tipo === 'moov') {
      if (++nivel > NIVELES) return null
      hasta = i + largo
      i += cabecera
      continue
    }
    if (tipo === 'mvhd') {
      const d = await leer(f, i + cabecera, 32)
      return d[0] === 1 ? Number(d.readBigUInt64BE(24)) / d.readUInt32BE(20) : d.readUInt32BE(16) / d.readUInt32BE(12)
    }
    i += largo
  }
  return null
}

/**
 * Video grabado en el navegador: no trae la duración. Se estima, como hacía Laravel, con la hora del primer bloque y la
 * del último que aparece en el último MB.
 */
async function porBloques(f: FileHandle, fin: number): Promise<number | null> {
  const horas = (b: Buffer): number[] => {
    const r: number[] = []
    for (let i = b.indexOf(BLOQUE); i >= 0 && i + 16 < b.length; i = b.indexOf(BLOQUE, i + 4)) {
      const t = i + 4 + Math.clz32(b[i + 4]!) - 23
      const n = (b[t + 1] ?? 0) & 0x7f
      if (b[t] === 0xe7 && n >= 1 && n <= 6 && t + 2 + n <= b.length) r.push(b.readUIntBE(t + 2, n))
    }
    return r
  }
  const MB = 1024 * 1024
  const primera = horas(await leer(f, 0, Math.min(fin, MB)))[0]
  const ultimas = horas(await leer(f, Math.max(0, fin - MB), Math.min(fin, MB)))
  return primera === undefined || !ultimas.length ? null : Math.max(...ultimas) - primera
}

const BLOQUE = Buffer.from('1f43b675', 'hex')
const SEGMENTO = 0x18538067
const INFO = 0x1549a966
async function webm(f: FileHandle, fin: number): Promise<number | null> {
  let escala = 1_000_000
  let duracion: number | null = null
  let vueltas = 0
  const recorrer = async (desde: number, hasta: number, dentroDeInfo: boolean, nivel = 0): Promise<boolean> => {
    if (nivel > NIVELES) return false
    for (let i = desde; i < hasta && vueltas < LECTURAS; vueltas++) {
      const c = await leer(f, i, 12)
      if (c.length < 2) return false
      const nId = Math.clz32(c[0]!) - 23
      if (nId > 4) return false
      const id = c.readUIntBE(0, nId)
      const nLargo = Math.clz32(c[nId]!) - 23
      if (nLargo > 8) return false
      let largo = c[nId]! & (0xff >> nLargo)
      let desconocido = largo === (0xff >> nLargo)
      for (let k = 1; k < nLargo; k++) { const b = c[nId + k]!; largo = largo * 256 + b; desconocido &&= b === 0xff }
      const dato = i + nId + nLargo
      const cierre = desconocido ? hasta : dato + largo
      if (id === SEGMENTO) return recorrer(dato, Math.min(cierre, fin), false, nivel + 1)
      if (id === INFO) { await recorrer(dato, Math.min(cierre, fin), true, nivel + 1); return true }
      // Los dos datos que se leen son números de hasta 8 bytes.
      if (dentroDeInfo && (id === 0x2ad7b1 || id === 0x4489) && (largo < 1 || largo > 8)) return false
      if (dentroDeInfo && id === 0x2ad7b1) escala = (await leer(f, dato, largo)).readUIntBE(0, largo)
      if (dentroDeInfo && id === 0x4489) { const d = await leer(f, dato, largo); duracion = largo === 8 ? d.readDoubleBE(0) : d.readFloatBE(0) }
      if (desconocido) return false
      i = cierre
    }
    return false
  }
  await recorrer(0, fin, false)
  duracion ??= await porBloques(f, fin)
  return duracion === null ? null : (duracion * escala) / 1e9
}
