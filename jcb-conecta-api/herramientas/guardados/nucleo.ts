import { readFileSync } from 'node:fs'
import { Redis } from 'ioredis'
import pg from 'pg'
import { config } from '../../src/config.ts'
import contrato from '../../src/contrato.json' with { type: 'json' }

/**
 * Piezas de «comparar-guardados.ts»: hace los mismos guardados en Laravel y en Node, cada uno con su copia de la base, y compara
 * las respuestas y lo que quedó en las tablas. Nunca corre sobre la base de trabajo: las dos bases deben llamarse «cmp_…».
 * No incluye los casos en que Laravel falla y Node no (E64 a E66): textos en campos de número, invitar sin «rubro» y repetir la
 * dirección principal.
 */
const [a, b, baseA, baseB] = process.argv.slice(2, 6) as [string, string, string, string]
if (![baseA, baseB].every((x) => /^cmp_/.test(x ?? ''))) throw new Error('Las bases a comparar deben ser copias llamadas «cmp_…».')
const tokens = Object.fromEntries((process.env.TOKENS ?? '').split(',').map((t) => [t.slice(0, t.indexOf('=')), t.slice(t.indexOf('=') + 1)]))
export const [foto, video, largo] = (process.env.ARCHIVOS ?? '').split(',').map((r) => readFileSync(r))
const bases = [baseA, baseB].map((database) => new pg.Pool({ ...config.base, database, max: 2 }))
const redis = new Redis(process.env.REDIS_COMPARAR ?? 'redis://127.0.0.1:6390/14')

export const CLAVE = 'clave-de-comparacion'
const normal = (v: unknown): unknown => typeof v === 'string'
  ? v.replace(/(expires|signature)=\w+/g, '$1=').replace(/\/pagar\/\w{48}/, "/pagar/x").replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f-]{22}/g, 'UUID').replace(/^(\d{4}-\d\d-\d\d)[T ]\d\d:\d\d:.*/, '$1').replace(/127\.0\.0\.1(:\d+)?/g, 'servidor')
  : Array.isArray(v) ? v.map(normal) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, normal(x)])) : v
function diferencias(x: any, y: any, donde = ''): string[] {
  if (x && y && typeof x === 'object' && typeof y === 'object' && Array.isArray(x) === Array.isArray(y)) return [...new Set([...Object.keys(x), ...Object.keys(y)])].flatMap((k) => diferencias(x[k], y[k], `${donde}.${k}`))
  return Object.is(x, y) ? [] : [`${donde || 'cuerpo'}: ${JSON.stringify(x)?.slice(0, 200)} | ${JSON.stringify(y)?.slice(0, 200)}`]
}
let iguales = 0
let distintas = 0
const informar = (que: string, d: string[]) => { if (d.length) { distintas++; console.log(`${que}\n    ${d.slice(0, 6).join('\n    ')}`) } else iguales++ }

export type Campos = Record<string, string | Blob | Blob[] | string[]>
/** Una dirección mal escrita respondería «no existe» en los dos lados y contaría como igual: se detiene aquí. */
const rutas = contrato.rutas.map((r) => ({ metodo: r.metodo, forma: new RegExp(`^${r.ruta.replace(/\{\w+\??\}/g, '[^/]+')}$`) }))
function exigirRuta(metodo: string, ruta: string): void {
  if (!rutas.some((r) => r.metodo === metodo && r.forma.test(`/api/${ruta.split('?')[0]}`))) throw new Error(`La comparación pide una ruta que no existe: ${metodo} ${ruta}`)
}
export async function hacer(quien: string, metodo: string, ruta: string, cuerpo?: object | Campos, formulario = false) {
  exigirRuta(metodo, ruta)
  const [x, y] = await Promise.all([a, b].map(async (servidor) => {
    let body: FormData | string | undefined
    if (formulario) {
      const f = new FormData()
      for (const [k, v] of Object.entries(cuerpo as Campos)) for (const e of Array.isArray(v) ? v : [v]) f.append(k, e as string)
      body = f
    } else if (cuerpo) body = JSON.stringify(cuerpo)
    const r = await fetch(`${servidor}/api/${ruta}`, { method: metodo, body, headers: { accept: 'application/json', ...(formulario ? {} : { 'content-type': 'application/json' }), ...(tokens[quien] ? { authorization: `Bearer ${tokens[quien]}` } : {}) } })
    const t = await r.text()
    return { estado: r.status, cuerpo: normal(r.headers.get('content-type')?.includes('json') ? JSON.parse(t) : `${t.length} letras`) }
  }))
  informar(`${quien} ${metodo} ${ruta} ${JSON.stringify(cuerpo)?.slice(0, 120) ?? ''}`, diferencias(x, y))
  await redis.flushdb()
}
export const enviar = (quien: string, ruta: string, campos: Campos) => hacer(quien, 'POST', ruta, campos, true)
export const sql = (consulta: string) => Promise.all(bases.map((p) => p.query(consulta)))
export const archivo = (b: Buffer | undefined, nombre: string) => new File([new Uint8Array(b!)], nombre)
export const pdf = (nombre = 'documento.pdf') => archivo(Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'), nombre)
export const jpg = (nombre = 'foto.jpg') => archivo(foto, nombre)
/** Un dato de la copia de Laravel: el id de un registro que las dos bases crearon igual. */
export const dato = async (consulta: string) => Number(Object.values((await sql(consulta))[0]!.rows[0] ?? {})[0])

/** Compara todas las tablas y muestra el resultado. */
export async function terminar(): Promise<void> {
  console.log(`Respuestas: ${iguales} iguales, ${distintas} distintas.`)
  iguales = distintas = 0
  const FUERA = ['personal_access_tokens', 'cache', 'cache_locks', 'sessions', 'jobs', 'migrations', 'failed_jobs', 'job_batches']
  const AZAR = ['password', 'token_hash', 'token', 'remember_token', 'ip', 'agente', 'user_agent']
  const tablas = (await bases[0]!.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY 1")).rows.map((r) => r.tablename as string).filter((t) => !FUERA.includes(t))
  for (const t of tablas) {
    const [x, y] = await Promise.all(bases.map(async (p) => (await p.query(`SELECT to_jsonb(t) AS f FROM ${t} t ORDER BY 1`)).rows.map(({ f }) => {
      for (const k of AZAR) if (f[k]) f[k] = 'x'
      if (['fabricantes', 'compradores'].includes(t) && f.razon_social !== undefined && f.codigo_referido) f.codigo_referido = `${f.codigo_referido[0]}${f.codigo_referido.length}`
      return normal(f)
    }).sort((m: any, n: any) => (m.id ?? 0) - (n.id ?? 0))))
    informar(`tabla ${t} (${x!.length} | ${y!.length})`, diferencias(x, y))
  }
  console.log(`Tablas: ${iguales} iguales, ${distintas} distintas.`)
  await Promise.all([...bases.map((p) => p.end()), redis.quit()])
}
