import { olvidarEnLaravel } from './ajustes.ts'
import { actualizar, base, insertar, transaccion, type Fila } from './base.ts'
import { anotar } from './bitacora.ts'
import { aleatorio, crearHuella } from './cifrado.ts'
import { enlaceCreacion } from './empresas.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { NIVELES, type Nivel } from './permisos.ts'
import type { Contexto } from './ruta.ts'
import { cerrarTodas } from './sesion.ts'
import { usuarioPorId, type Usuario } from './usuario.ts'

/** Equipo y permisos: usuarios internos de JCB y matriz de permisos por rol (P-47). */
const MODULO = 'Equipo y permisos'
const ADMIN = 'administrador'
const rolesInternos = () => base.filas("SELECT id, clave, nombre FROM roles WHERE tipo = 'interno' ORDER BY orden, id")
export const rolInterno = (id: unknown) => (/^\d{1,15}$/.test(String(id)) ? base.una("SELECT id, clave, nombre FROM roles WHERE id = $1 AND tipo = 'interno'", [id]) : Promise.resolve(undefined))

export async function pantallaEquipo() {
  const [usuarios, roles] = await Promise.all([base.filas(`SELECT u.id, u.name AS nombre, u.email AS correo, json_build_object('id', r.id, 'nombre', r.nombre) AS rol, u.activo, u.ultimo_acceso_at, u.two_factor_confirmado_at IS NOT NULL AS dos_pasos_activo
    FROM users u JOIN roles r ON r.id = u.rol_id AND r.tipo = 'interno' WHERE u.deleted_at IS NULL ORDER BY u.name, u.id`), rolesInternos()])
  return { usuarios, roles }
}
export async function usuarioDe(id: number): Promise<Usuario> {
  const u = await usuarioPorId(id)
  if (!u) throw new ErrorApi(404, 'El registro no existe.')
  return u
}
function exigirInterno(u: Usuario): void {
  if (u.rol?.tipo !== 'interno') throw new ErrorApi(404, 'El usuario no pertenece al equipo de JCB.')
}
/** Nadie conoce la contraseña inicial: el usuario crea la suya con el enlace que recibe por correo. */
export async function crearUsuario(c: Contexto, d: { nombre: string; correo: string; rol: Fila }): Promise<number> {
  const password = await crearHuella(aleatorio(32))
  const { id, enviar } = await transaccion(async (tx) => {
    const id = await insertar(tx, 'users', { name: d.nombre, email: d.correo, password, rol_id: d.rol.id, activo: true, created_by: c.usuario.id, updated_by: c.usuario.id })
    await anotar(tx, c, `Agregó al usuario interno «${d.nombre}» (${d.rol.nombre})`, MODULO, ['User', id])
    return { id, enviar: await enlaceCreacion(tx, { name: d.nombre, email: d.correo }) }
  })
  enviar()
  return id
}
export async function reenviarAcceso(u: Usuario): Promise<void> {
  exigirInterno(u)
  ;(await transaccion((tx) => enlaceCreacion(tx, u)))()
}
export async function cambiarUsuario(c: Contexto, usuario: Usuario, d: { rol?: Fila; activo?: boolean }): Promise<void> {
  exigirInterno(usuario)
  if (usuario.id === c.usuario.id && (d.rol || d.activo === false)) throw errorValidacion({ usuario: 'No puedes cambiar tu propio rol ni desactivarte.' })
  await transaccion(async (tx) => {
    // Con los administradores bloqueados, dos cambios a la vez no dejan a la plataforma sin ninguno.
    const admins = await tx.filas('SELECT u.id FROM users u JOIN roles r ON r.id = u.rol_id WHERE r.clave = $1 AND u.activo AND u.deleted_at IS NULL ORDER BY u.id FOR UPDATE OF u', [ADMIN])
    const u = (await tx.una('SELECT id, rol_id, activo FROM users WHERE id = $1 FOR UPDATE', [usuario.id]))!
    const cambiaRol = d.rol !== undefined && d.rol.id !== u.rol_id
    if ((cambiaRol || d.activo === false) && admins.length <= 1 && admins.some((a) => a.id === u.id)) throw errorValidacion({ usuario: 'Debe quedar al menos un Administrador activo.' })
    if (cambiaRol) {
      await actualizar(tx, 'users', u.id, { rol_id: d.rol!.id, updated_by: c.usuario.id })
      await anotar(tx, c, `Cambió el rol de «${usuario.name}» a ${d.rol!.nombre}`, MODULO, ['User', u.id])
    }
    if (d.activo !== undefined && d.activo !== u.activo) {
      await actualizar(tx, 'users', u.id, { activo: d.activo, updated_by: c.usuario.id })
      if (!d.activo) await cerrarTodas(u.id, 0, tx)
      await anotar(tx, c, `${d.activo ? 'Activó' : 'Desactivó'} al usuario «${usuario.name}»`, MODULO, ['User', u.id])
    }
  })
}

/** Nivel de cada rol interno en cada módulo interno (los del Administrador). El Administrador siempre aprueba y no se edita. */
export async function matriz() {
  const [roles, filas] = await Promise.all([rolesInternos(), base.filas("SELECT rm.rol_id, rm.nivel, m.clave, m.nombre FROM rol_modulo rm JOIN modulos m ON m.id = rm.modulo_id JOIN roles r ON r.id = rm.rol_id WHERE m.activo AND r.tipo = 'interno'")])
  const admin = roles.find((r) => r.clave === ADMIN)
  const nivel = new Map(filas.map((f) => [`${f.rol_id}|${f.clave}`, f.nivel]))
  return { niveles: NIVELES, roles: roles.map((r) => ({ id: r.id, nombre: r.nombre, editable: r !== admin })),
    modulos: filas.filter((f) => f.rol_id === admin?.id).sort((a, b) => (a.nombre < b.nombre ? -1 : 1)).map((m) => ({ clave: m.clave, nombre: m.nombre,
      niveles: Object.fromEntries(roles.map((r) => [r.id, r === admin ? 'aprobar' : nivel.get(`${r.id}|${m.clave}`) ?? null])) })) }
}
/** Sin nivel, el rol pierde el módulo. Al dar acceso, el módulo toma la sección y el orden del menú del Administrador. */
export async function cambiarNivel(c: Contexto, rol: Fila, clave: string, nivel: Nivel | null): Promise<void> {
  if (rol.clave === ADMIN) throw errorValidacion({ rol_id: 'El Administrador tiene acceso total y no se modifica.' })
  await transaccion(async (tx) => {
    await tx.una('SELECT id FROM roles WHERE id = $1 FOR UPDATE', [rol.id])
    const b = await tx.una('SELECT rm.*, m.nombre FROM rol_modulo rm JOIN modulos m ON m.id = rm.modulo_id JOIN roles r ON r.id = rm.rol_id WHERE r.clave = $1 AND m.clave = $2', [ADMIN, clave])
    if (!b) throw errorValidacion({ modulo: 'El módulo no es de uso interno.' })
    const actual = await tx.una('SELECT id, nivel FROM rol_modulo WHERE rol_id = $1 AND modulo_id = $2', [rol.id, b.modulo_id])
    if ((actual?.nivel ?? null) === nivel) return
    if (nivel === null) await tx.ejecutar('DELETE FROM rol_modulo WHERE id = $1', [actual!.id])
    else if (actual) await actualizar(tx, 'rol_modulo', actual.id, { nivel })
    else await insertar(tx, 'rol_modulo', { rol_id: rol.id, modulo_id: b.modulo_id, seccion: b.seccion, titulo: b.titulo, orden_seccion: b.orden_seccion, orden: b.orden, nivel })
    await anotar(tx, c, `Permiso de ${rol.nombre} en «${b.nombre}»: ${actual?.nivel ?? 'sin acceso'} → ${nivel ?? 'sin acceso'}`, MODULO, undefined)
  })
  await olvidarEnLaravel(`rol:${rol.id}:niveles`)
}
