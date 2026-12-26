import type { FastifyRequest } from 'fastify'
import { base, transaccion, type Base } from './base.ts'
import { aleatorio, sha256 } from './cifrado.ts'
import { config } from './config.ts'
import { ErrorApi } from './errores.ts'
import { enMinutos, paraBase } from './fechas.ts'
import type { RutaContrato } from './permisos.ts'
import { esAdministrador, usuarioPorId, type Usuario } from './usuario.ts'

/** Tipo con que Laravel guarda al dueño del token; se conserva para que los dos sistemas acepten las mismas sesiones. */
const DUENO = 'App\\Models\\User'

export interface Token {
  id: number; name: string; token: string; abilities: string; expires_at: string | null; created_at: string
  actividad_at: string | null; visto_por: number | null; tokenable_id: number
}
export interface Sesion { usuario: Usuario; token: Token }

const noAutenticado = () => new ErrorApi(401, 'Tu sesión no es válida o venció. Ingresa de nuevo.', { codigo: 'no_autenticado' })
const paso = (fecha: string | null, minutos = 0) => fecha !== null && Date.parse(fecha) + minutos * 60_000 <= Date.now()

/** Identifica al dueño del token y aplica vencimiento, inactividad, usuario desactivado y «ver como». */
export async function autenticar(r: FastifyRequest, habilidad: 'acceso' | 'dos-pasos', ruta: RutaContrato): Promise<Sesion> {
  const m = /^Bearer\s+(?:(\d{1,18})\|)?(\S+)$/i.exec(r.headers.authorization ?? '')
  if (!m) throw noAutenticado()
  const token = await base.una<Token>('SELECT * FROM personal_access_tokens WHERE token = $1 AND tokenable_type = $2', [sha256(m[2]!), DUENO])
  if (!token || (m[1] && Number(m[1]) !== token.id) || paso(token.expires_at) || paso(token.created_at, config.seguridad.tokenMinutos)) throw noAutenticado()
  const usuario = await usuarioPorId(token.tokenable_id)
  if (!usuario) throw noAutenticado()
  const habilidades: string[] = JSON.parse(token.abilities ?? '[]')
  if (!habilidades.includes(habilidad) && !habilidades.includes('*')) throw new ErrorApi(403, 'Invalid ability provided.')
  if (habilidad === 'dos-pasos') return { usuario, token }

  if (!usuario.activo) {
    await cerrarTodas(usuario.id)
    throw new ErrorApi(401, 'Tu usuario está desactivado.', { codigo: 'usuario_inactivo' })
  }
  if (paso(token.actividad_at, config.seguridad.inactividadMinutos)) {
    await cerrar(token.id)
    throw new ErrorApi(401, 'Tu sesión se cerró por inactividad. Ingresa de nuevo.', { codigo: 'sesion_inactiva' })
  }
  // La actividad se guarda como máximo una vez por minuto.
  if (!token.actividad_at || paso(token.actividad_at, 1)) {
    await base.ejecutar('UPDATE personal_access_tokens SET actividad_at = $2, last_used_at = $2, updated_at = $2 WHERE id = $1', [token.id, paraBase()])
  }
  if (token.visto_por) await limitarVerComo(r.method, usuario, token, ruta.nombre)
  return { usuario, token }
}

/** V5 (D-29): al ver como otro usuario solo se consulta; el chat y las sesiones son privados. */
async function limitarVerComo(metodo: string, visto: Usuario, token: Token, ruta: string): Promise<void> {
  const admin = await usuarioPorId(token.visto_por!)
  if (!admin?.activo || !esAdministrador(admin)) {
    await cerrar(token.id)
    throw new ErrorApi(401, 'La vista como otro usuario terminó.', { codigo: 'no_autenticado' })
  }
  if (['chat.index', 'chat.show', 'cuenta.sesiones'].includes(ruta)) {
    throw new ErrorApi(403, ruta.startsWith('chat.') ? 'Las conversaciones se revisan en «Chat · revisión», con tu propia cuenta.' : 'Estos datos son privados del usuario.', { codigo: 'ver_como' })
  }
  const permitidas = ['ver-como.terminar', 'auth.logout', 'mi-membresia.calcular', 'mi-publicidad.calcular']
  if (!['GET', 'HEAD', 'OPTIONS'].includes(metodo) && !permitidas.includes(ruta)) {
    throw new ErrorApi(403, `Estás viendo la plataforma como ${visto.name}: es solo de consulta. Vuelve a tu cuenta para hacer cambios.`, { codigo: 'ver_como' })
  }
}

interface NuevoToken { nombre: string; habilidad: string; minutos: number; r?: FastifyRequest; vistoPor?: number }
export async function crearToken(tx: Base, usuarioId: number, n: NuevoToken): Promise<string> {
  const texto = aleatorio(40)
  const ahora = paraBase()
  const f = await tx.una<{ id: number }>(`INSERT INTO personal_access_tokens
      (tokenable_type, tokenable_id, name, token, abilities, expires_at, created_at, updated_at, actividad_at, ip, dispositivo, visto_por)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $7, $8, $9, $10, $11) RETURNING id`,
  [DUENO, usuarioId, n.nombre, sha256(texto), JSON.stringify([n.habilidad]), paraBase(enMinutos(n.minutos)), ahora,
    n.r ? ahora : null, n.r?.ip ?? null, n.r ? dispositivo(n.r.headers['user-agent']) : null, n.vistoPor ?? null])
  return `${f!.id}|${texto}`
}

/** Token de acceso completo; registra el último ingreso. */
export async function crearAcceso(tx: Base, u: Usuario, r: FastifyRequest): Promise<string> {
  await tx.ejecutar('UPDATE users SET ultimo_acceso_at = $2, updated_at = $2 WHERE id = $1', [u.id, paraBase()])
  return crearToken(tx, u.id, { nombre: 'acceso', habilidad: 'acceso', minutos: config.seguridad.tokenMinutos, r })
}
/** Token corto que solo sirve para el segundo paso. */
export const crearTemporal = (u: Usuario) => transaccion((tx) =>
  crearToken(tx, u.id, { nombre: 'dos-pasos', habilidad: 'dos-pasos', minutos: config.seguridad.tokenTemporalMinutos }))

export const cerrar = (id: number, tx: Base = base) => tx.ejecutar('DELETE FROM personal_access_tokens WHERE id = $1', [id])
export const cerrarTodas = (usuarioId: number, excepto = 0, tx: Base = base) =>
  tx.ejecutar('DELETE FROM personal_access_tokens WHERE tokenable_type = $1 AND tokenable_id = $2 AND id <> $3', [DUENO, usuarioId, excepto])
export const cerrarDe = (usuarioId: number, id: number, tx: Base = base) =>
  tx.ejecutar('DELETE FROM personal_access_tokens WHERE tokenable_type = $1 AND tokenable_id = $2 AND id = $3', [DUENO, usuarioId, id])
export const cerrarTemporales = (usuarioId: number) =>
  base.ejecutar("DELETE FROM personal_access_tokens WHERE tokenable_type = $1 AND tokenable_id = $2 AND name = 'dos-pasos'", [DUENO, usuarioId])

export async function activas(usuarioId: number, actual: number) {
  const filas = await base.filas(`SELECT id, dispositivo, ip, actividad_at FROM personal_access_tokens
    WHERE tokenable_type = $1 AND tokenable_id = $2 AND name = 'acceso' AND (expires_at IS NULL OR expires_at > $3) ORDER BY actividad_at DESC NULLS LAST`, [DUENO, usuarioId, paraBase()])
  return filas.map((t) => ({ id: t.id, dispositivo: t.dispositivo ?? 'Dispositivo desconocido', ip: t.ip, actividad_at: t.actividad_at, actual: t.id === actual }))
}

/** Navegador y sistema, a partir de lo que declara el programa. */
export function dispositivo(ua: string | undefined): string {
  if (!ua) return 'Dispositivo desconocido'
  const buscar = (pares: [string, string][], otro: string) => pares.find(([marca]) => ua.includes(marca))?.[1] ?? otro
  const navegador = buscar([['JCBConectaApp', 'App JCB CONECTA'], ['Edg/', 'Edge'], ['OPR/', 'Opera'], ['Firefox/', 'Firefox'], ['Chrome/', 'Chrome'], ['Safari/', 'Safari']], 'Navegador')
  const sistema = buscar([['Android', 'Android'], ['iPhone', 'iOS'], ['iPad', 'iOS'], ['Windows', 'Windows'], ['Mac OS', 'macOS'], ['Linux', 'Linux']], 'otro sistema')
  return `${navegador} · ${sistema}`
}
