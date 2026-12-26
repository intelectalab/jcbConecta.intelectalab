import './variables.ts'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { rmSync } from 'node:fs'
import { DISCO } from './variables.ts'

/** Laravel simulado: devuelve lo que recibió, para comprobar el puente. */
const laravel = createServer((r, s) => {
  const partes: Buffer[] = []
  r.on('data', (p) => partes.push(p))
  r.on('end', () => {
    s.writeHead(r.url === '/api/falla' ? 500 : 201, { 'content-type': 'application/json', 'x-de': 'laravel' })
    s.end(JSON.stringify({ metodo: r.method, ruta: r.url, host: r.headers.host, tipo: r.headers['content-type'], largo: Buffer.concat(partes).length, auth: r.headers.authorization }))
  })
})
await new Promise<void>((listo) => laravel.listen(0, '127.0.0.1', listo))
process.env.LARAVEL_URL = `http://127.0.0.1:${(laravel.address() as AddressInfo).port}`

const { crearApp } = await import('../src/app.ts')
const { base, grupo } = await import('../src/base.ts')
const { crearHuella } = await import('../src/cifrado.ts')
const { config } = await import('../src/config.ts')
const { redis } = await import('../src/limites.ts')
export const { enviados } = await import('../src/correo.ts')
export { base, DISCO, laravel }
if (config.base.database !== 'jcb_conecta_prueba') throw new Error('Importa «./variables.ts» antes que cualquier archivo de src: la configuración se leyó sin las variables de prueba.')
export const app = await crearApp({ registro: false })

export const CLAVE = 'Clave-Prueba-123'
const huella = await crearHuella(CLAVE)
let n = 0

/** Vacía la base de pruebas. Antes comprueba a qué base, Redis y disco está conectada: nunca borra los de trabajo. */
export async function limpiar(): Promise<void> {
  const real = (await base.una('SELECT current_database() AS nombre'))!.nombre
  if (real !== 'jcb_conecta_prueba' || redis.options.db !== 15 || config.archivos !== DISCO) throw new Error(`Las pruebas apuntan a «${real}», no a la base de pruebas. No se borró nada.`)
  enviados.length = 0
  await base.ejecutar('TRUNCATE users, personal_access_tokens, bitacora, notificaciones, preferencias_notificacion, consentimientos, dispositivos, password_reset_tokens, password_creation_tokens, compradores, fabricantes, productos, referidos, empresa_documentos, contrataciones_publicidad CASCADE')
  await redis.call('FLUSHDB')
}

export async function crearUsuario(rol = 'administrador', d: { email?: string; name?: string; activo?: boolean; empresa?: number } = {}): Promise<{ id: number; email: string; name: string }> {
  n++
  const u = { email: d.email ?? `usuario${n}@prueba.local`, name: d.name ?? `Usuario ${n}` }
  const f = await base.una(`INSERT INTO users (name, email, password, rol_id, activo, comprador_id, fabricante_id) VALUES ($1, $2, $3, (SELECT id FROM roles WHERE clave = $4), $5, $6, $7) RETURNING id`,
    [u.name, u.email, huella, rol, d.activo ?? true, rol === 'comprador' ? d.empresa ?? null : null, rol === 'fabricante' ? d.empresa ?? null : null])
  return { id: f!.id, ...u }
}

export async function crearFabricante(estado = 'Aprobado'): Promise<number> {
  return (await base.una("INSERT INTO fabricantes (razon_social, ruc, rubro, plan_id, estado, codigo_referido, fecha_alta) VALUES ('Textiles Uno', '20111', 'Polos', (SELECT min(id) FROM planes WHERE tipo = 'fabricante'), $1, $2, now()) RETURNING id", [estado, `F${++n}`]))!.id
}

export async function crearComprador(estado = 'Activo'): Promise<number> {
  return (await base.una("INSERT INTO compradores (razon_social, rif, pais, ciudad, contacto, plan_id, estado, codigo_referido, fecha_alta, created_at) VALUES ('Compradora', $3, 'Venezuela', 'Caracas', 'Ana', (SELECT min(id) FROM planes WHERE tipo = 'comprador'), $1, $2, now(), now()) RETURNING id", [estado, `C${++n}`, `J-${n}`]))!.id
}
/** Crea un usuario y devuelve su sesión. */
export async function sesion(rol: string, empresa?: number): Promise<string> {
  const u = await crearUsuario(rol, { empresa, ...(['comprador', 'fabricante'].includes(rol) ? {} : { email: 'prueba.compartida@prueba.local' }) })
  return (await ingresar(u.email)).datos.token
}

interface Pedido { token?: string; cuerpo?: object; formulario?: FormData; ip?: string; agente?: string }
export async function pedir(metodo: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', ruta: string, p: Pedido = {}) {
  const formulario = p.formulario ? new Response(p.formulario) : undefined
  const r = await app.inject({ method: metodo, url: `/api/${ruta}`, remoteAddress: p.ip ?? '127.0.0.1', payload: formulario ? Buffer.from(await formulario.arrayBuffer()) : p.cuerpo,
    headers: { ...(formulario ? { 'content-type': formulario.headers.get('content-type')! } : {}), ...(p.token ? { authorization: `Bearer ${p.token}` } : {}), ...(p.agente ? { 'user-agent': p.agente } : {}) } })
  return { estado: r.statusCode, datos: r.json(), cabeceras: r.headers }
}
export const ingresar = (correo: string, password = CLAVE, p: Pedido = {}) => pedir('POST', 'auth/login', { ...p, cuerpo: { correo, password } })

/** Formulario con los nombres que usa la web: «imagenes[]», «variantes[0][color]». */
export function formulario(campos: Record<string, string | File | (string | File)[]>): FormData {
  const f = new FormData()
  for (const [k, v] of Object.entries(campos)) for (const x of Array.isArray(v) ? v : [v]) f.append(k, x)
  return f
}
const archivo = (contenido: Buffer, nombre: string) => new File([new Uint8Array(contenido)], nombre)
export const pdf = (nombre = 'documento.pdf', bytes = 100) => archivo(Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(bytes)]), nombre)
export const png = (nombre = 'foto.png', bytes = 100) => archivo(Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(bytes)]), nombre)
/** Video MP4 mínimo que declara la duración indicada. */
export function mp4(segundos: number, nombre = 'video.mp4'): File {
  const caja = (tipo: string, dato: Buffer) => { const c = Buffer.alloc(8); c.writeUInt32BE(dato.length + 8); c.write(tipo, 4, 'latin1'); return Buffer.concat([c, dato]) }
  const mvhd = Buffer.alloc(100)
  mvhd.writeUInt32BE(1000, 12); mvhd.writeUInt32BE(segundos * 1000, 16)
  return archivo(Buffer.concat([caja('ftyp', Buffer.from('isom\0\0\0\0isom')), caja('free', Buffer.alloc(50)), caja('moov', caja('mvhd', mvhd))]), nombre)
}

export async function cerrarTodo(): Promise<void> {
  await app.close()
  await Promise.allSettled([grupo.end(), redis.quit()])
  laravel.close()
  rmSync(DISCO, { recursive: true, force: true })
}
