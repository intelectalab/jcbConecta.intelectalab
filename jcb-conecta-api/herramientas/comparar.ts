import { request } from 'node:http'
import contrato from '../src/contrato.json' with { type: 'json' }

/**
 * Manda las mismas solicitudes a dos servidores y muestra las diferencias. Solo consulta: no guarda nada.
 * FILTRO (opcional): expresión para comparar solo las rutas que la cumplan.
 * IDS (opcional): registros que se piden en las rutas con «{id}».
 * Uso: TOKENS="etiqueta=token,etiqueta=token" npm run comparar -- http://127.0.0.1:8001 http://127.0.0.1:4000
 */
const [a, b] = process.argv.slice(2)
const tokens = (process.env.TOKENS ?? '').split(',').filter(Boolean).map((t) => [t.slice(0, t.indexOf('=')), t.slice(t.indexOf('=') + 1)] as const)
if (!a || !b || !tokens.length) throw new Error('Faltan las dos direcciones o TOKENS.')

interface Respuesta { estado: number; tipo: string; cuerpo: string }
const pedir = (base: string, metodo: string, ruta: string, token?: string, cuerpo?: string) => new Promise<Respuesta>((listo, falla) => {
  const u = new URL(base)
  const r = request({ host: u.hostname, port: u.port, path: ruta, method: metodo, headers: { host: 'conecta.comparar', accept: 'application/json',
    ...(token ? { authorization: `Bearer ${token}` } : {}), ...(cuerpo ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(cuerpo) } : {}) } }, (s) => {
    const partes: Buffer[] = []
    s.on('data', (p) => partes.push(p)); s.on('error', falla)
    s.on('end', () => listo({ estado: s.statusCode!, tipo: String(s.headers['content-type']).split(';')[0]!, cuerpo: Buffer.concat(partes).toString() }))
  })
  r.setTimeout(30_000, () => r.destroy(new Error(`${metodo} ${ruta} no respondió en ${base}`)))
  r.on('error', falla); r.end(cuerpo)
})

/** Quita lo que cambia en cada solicitud: firmas y vencimientos de enlaces, y la hora en segundos. */
const normal = (v: unknown): unknown => typeof v === 'string' ? v.replace(/(expires|signature)=\w+/g, '$1=').replace(/^(\d{4}-\d\d-\d\dT\d\d:\d\d):.*/, '$1')
  : Array.isArray(v) ? v.map(normal) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, normal(x)])) : v

function diferencias(x: any, y: any, donde = ''): string[] {
  if (x && y && typeof x === 'object' && typeof y === 'object' && Array.isArray(x) === Array.isArray(y)) {
    return [...new Set([...Object.keys(x), ...Object.keys(y)])].flatMap((k) => diferencias(x[k], y[k], `${donde}.${k}`))
  }
  return Object.is(x, y) ? [] : [`${donde || 'cuerpo'}: ${JSON.stringify(x)?.slice(0, 90)} | ${JSON.stringify(y)?.slice(0, 90)}`]
}

const IDS = (process.env.IDS ?? '1,2,99999').split(',')
const rutas: [string, string, string?][] = contrato.rutas.filter((r) => r.metodo === 'GET' && !r.ruta.includes('media/'))
  .flatMap((r): [string, string][] => (r.ruta.includes('{') ? (/\{(id|orden|comprador|fabricante|usuario|producto)\}/.test(r.ruta) ? IDS : []) : ['']).map((id) => [r.metodo, r.ruta.replace(/\{tipo\}/, 'comprador').replace(/\{\w+\}/, id)]))
rutas.push(['PUT', '/api/cuenta/perfil', '{}'], ['PUT', '/api/cuenta/password', '{"password_actual":"x","password":"abc"}'], ['PUT', '/api/cuenta/preferencias', '{"preferencias":[{"evento":"x","app":"q"}]}'],
  ['PUT', '/api/cuenta/whatsapp', '{"numero":"123"}'], ['DELETE', '/api/cuenta/sesiones/999999'], ['POST', '/api/notificaciones/dispositivo', '{"plataforma":"x"}'], ['POST', '/api/cuenta/dos-pasos/confirmar', '{}'],
  ['GET', '/api/no-existe'], ['GET', '/api/cuenta/sesiones/abc'], ['PATCH', '/api/menu'])

const filtro = new RegExp(process.env.FILTRO ?? '')
let iguales = 0
const malas: string[] = []
const estados: Record<number, number> = {}
async function una(quien: string, token: string | undefined, [metodo, ruta, cuerpo]: [string, string, string?]) {
  const [x, y] = await Promise.all([pedir(a!, metodo, ruta, token, cuerpo), pedir(b!, metodo, ruta, token, cuerpo)])
  estados[x.estado] = (estados[x.estado] ?? 0) + 1
  const d = x.estado !== y.estado ? [`estado ${x.estado} | ${y.estado} ${y.cuerpo.slice(0, 160)}`] : x.tipo !== y.tipo ? [`tipo ${x.tipo} | ${y.tipo}`]
    : x.tipo.includes('json') ? diferencias(normal(JSON.parse(x.cuerpo)), normal(JSON.parse(y.cuerpo))) : []
  if (d.length) malas.push(`${quien} ${metodo} ${ruta}\n    ${d.slice(0, 4).join('\n    ')}${d.length > 4 ? `\n    y ${d.length - 4} más` : ''}`)
  else iguales++
}
for (const [quien, token] of [['sin sesión', undefined] as const, ...tokens]) {
  const lista = token ? rutas.filter(([, r]) => filtro.test(r)) : rutas.filter(([, r]) => !/registro|publico|pagar/.test(r)).slice(0, 12)
  for (let i = 0; i < lista.length; i += 4) await Promise.all(lista.slice(i, i + 4).map((r) => una(quien, token, r)))
}
console.log(malas.join('\n'))
console.log(`${iguales} iguales, ${malas.length} distintas. Estados: ${JSON.stringify(estados)}`)
process.exitCode = malas.length ? 1 : 0
