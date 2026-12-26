import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'

// Las pruebas nunca usan la base de trabajo: se fija antes de cargar la aplicación.
Object.assign(process.env, { NODE_ENV: 'test', PG_BASE: 'jcb_conecta_prueba', REDIS_URL: 'redis://127.0.0.1:6390/15', BCRYPT_ROUNDS: '4',
  DOS_PASOS_EXCEPTUADOS: 'prueba.compartida@prueba.local', CORREO_MODO: 'log', WHATSAPP_MODO: 'prueba' })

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
const { redis } = await import('../src/limites.ts')
export const { enviados } = await import('../src/correo.ts')
export { base, laravel }
export const app = await crearApp({ registro: false })

export const CLAVE = 'Clave-Prueba-123'
const huella = await crearHuella(CLAVE)
let n = 0

export async function limpiar(): Promise<void> {
  enviados.length = 0
  await base.ejecutar('TRUNCATE users, personal_access_tokens, bitacora, notificaciones, preferencias_notificacion, consentimientos, dispositivos, password_reset_tokens, password_creation_tokens, compradores, fabricantes CASCADE')
  await redis.call('FLUSHDB')
}

export async function crearUsuario(rol = 'administrador', d: { email?: string; name?: string; activo?: boolean; empresa?: number } = {}): Promise<{ id: number; email: string; name: string }> {
  n++
  const u = { email: d.email ?? `usuario${n}@prueba.local`, name: d.name ?? `Usuario ${n}` }
  const f = await base.una(`INSERT INTO users (name, email, password, rol_id, activo, comprador_id, fabricante_id) VALUES ($1, $2, $3, (SELECT id FROM roles WHERE clave = $4), $5, $6, $7) RETURNING id`,
    [u.name, u.email, huella, rol, d.activo ?? true, rol === 'comprador' ? d.empresa ?? null : null, rol === 'fabricante' ? d.empresa ?? null : null])
  return { id: f!.id, ...u }
}

export async function crearFabricante(estado: string): Promise<number> {
  return (await base.una("INSERT INTO fabricantes (razon_social, ruc, rubro, plan_id, estado, codigo_referido, fecha_alta) VALUES ('Textiles Uno', '20111', 'Polos', (SELECT min(id) FROM planes WHERE tipo = 'fabricante'), $1, $2, now()) RETURNING id", [estado, `F${++n}`]))!.id
}

interface Pedido { token?: string; cuerpo?: object; ip?: string; agente?: string }
export async function pedir(metodo: 'GET' | 'POST' | 'PUT' | 'DELETE', ruta: string, p: Pedido = {}) {
  const r = await app.inject({ method: metodo, url: `/api/${ruta}`, remoteAddress: p.ip ?? '127.0.0.1', payload: p.cuerpo,
    headers: { ...(p.token ? { authorization: `Bearer ${p.token}` } : {}), ...(p.agente ? { 'user-agent': p.agente } : {}) } })
  return { estado: r.statusCode, datos: r.json(), cabeceras: r.headers }
}
export const ingresar = (correo: string, password = CLAVE, p: Pedido = {}) => pedir('POST', 'auth/login', { ...p, cuerpo: { correo, password } })

export async function cerrarTodo(): Promise<void> {
  await app.close()
  await Promise.allSettled([grupo.end(), redis.quit()])
  laravel.close()
}
