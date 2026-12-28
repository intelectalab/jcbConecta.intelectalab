import type { FastifyRequest } from 'fastify'
import contrato from '../contrato.json' with { type: 'json' }
import { base, transaccion, type Base } from '../base.ts'
import { registrar } from '../bitacora.ts'
import { codigoEnlace, comprobarClave, crearHuella } from '../cifrado.ts'
import { config } from '../config.ts'
import { enviarCorreo } from '../correo.ts'
import { confirmar, prepararConfiguracion, verificar } from '../dosPasos.ts'
import { ErrorApi, errorValidacion } from '../errores.ts'
import { paraBase } from '../fechas.ts'
import { contar, intentos, olvidar, segundosRestantes } from '../limites.ts'
import type { creadorDeRutas } from '../ruta.ts'
import { cerrar, cerrarTodas, crearAcceso, crearTemporal, crearToken, type Token } from '../sesion.ts'
import { dosPasosObligatorio, esAdministrador, exceptuado, requiereDosPasos, usuarioPorCorreo, usuarioPorId, type Usuario } from '../usuario.ts'
import { claveNueva, correo, obligatorio, texto, validar } from '../validar.ts'

const seg = config.seguridad
/** Huella de una clave que nadie conoce: si la cuenta no existe se compara igual, para que el tiempo no lo revele. */
const HUELLA_FALSA = await crearHuella('cuenta-que-no-existe')
const VER_COMO_MINUTOS = 60
/** Igual para una cuenta que no existe: si contara distinto, el bloqueo revelaría cuáles existen. */
const sinVariantes = (correo: string) => correo.normalize('NFKD').replace(/[\p{M}\p{C}]/gu, '').toLowerCase()

export function rutasAcceso({ publica, privada }: ReturnType<typeof creadorDeRutas>): void {
  publica('auth.login', async ({ r, respuesta }) => {
    const d = await validar(r.body, { correo: [obligatorio, correo], password: [obligatorio, texto] })
    // Tres límites (E10): correo e IP (corto), correo desde cualquier IP (largo, con aviso) e IP con cualquier correo.
    // E82: la base no distingue tildes ni mayúsculas; se cuenta con el correo guardado para que cada forma de escribirlo no sume aparte.
    const u = await usuarioPorCorreo(String(d.correo))
    const cuenta = sinVariantes(u?.email ?? String(d.correo))
    const porIp = `login:${cuenta}|${r.ip}`
    const porCorreo = `login-correo:${cuenta}`
    for (const [clave, max] of [[porIp, seg.loginMaxIntentos], [porCorreo, seg.loginMaxPorCorreo]] as const) {
      if ((await intentos(clave)) >= max) {
        throw new ErrorApi(429, `Demasiados intentos de ingreso. Vuelve a intentarlo en ${await segundosRestantes(clave)} segundos.`)
      }
    }
    const valida = await comprobarClave(String(d.password), u?.password ?? HUELLA_FALSA)
    if (!u || !valida) {
      await contar(porIp, seg.loginBloqueoSegundos)
      const n = await contar(porCorreo, seg.loginBloqueoCorreoMinutos * 60)
      if (u && n === seg.loginMaxPorCorreo) {
        const aviso = `Bloqueamos el ingreso a tu cuenta por ${seg.loginBloqueoCorreoMinutos} minutos tras varios intentos fallidos. Si no fuiste tú, cambia tu contraseña.`
        await registrar(base, { accion: 'Ingreso bloqueado por intentos fallidos', modulo: 'Seguridad', usuario: u, entidad: ['User', u.id], ip: r.ip })
        await enviarCorreo({ para: u.email, asunto: `${config.nombre}: ${aviso.slice(0, 80)}`, nombre: u.name, lineas: [aviso] })
      }
      throw errorValidacion({ correo: 'El correo o la contraseña no son correctos.' })
    }
    await olvidar(porIp)
    await olvidar(porCorreo)
    if (!u.activo) throw new ErrorApi(403, motivoInactivo(u))
    if (requiereDosPasos(u)) {
      const configurar = u.two_factor_confirmado_at === null
      return respuesta.send({ requiere_dos_pasos: true, configurar, token_temporal: await crearTemporal(u), ...(configurar ? await prepararConfiguracion(u) : {}) })
    }
    return concederAcceso(u, r)
  }, { limite: 'login' })

  privada('auth.dos-pasos', async ({ r, usuario: u, token }) => {
    const d = await validar(r.body, { codigo: [obligatorio, texto] })
    if (!(await verificar(u, String(d.codigo)))) throw errorValidacion({ codigo: 'El código no es correcto o ya venció.' })
    return concederAcceso(u, r, token)
  }, { limite: 'publica', dosPasos: true })

  publica('auth.recuperar', async ({ r }) => {
    const d = await validar(r.body, { correo: [obligatorio, correo] })
    const u = await usuarioPorCorreo(String(d.correo))
    // No se espera: el tiempo de respuesta tampoco debe revelar si la cuenta existe.
    if (u?.activo) enviarEnlace(u).catch((e: Error) => r.log.error({ error: e.message }, 'No se pudo crear el enlace de contraseña'))
    return { message: 'Si el correo está registrado, te enviamos un enlace para crear una contraseña nueva.' }
  }, { limite: 'publica' })

  publica('auth.restablecer', async ({ r }) => {
    const d = await validar(r.body, { token: [obligatorio, texto], correo: [obligatorio, correo], password: claveNueva }, { clave: 'password' })
    const u = await usuarioPorCorreo(String(d.correo))
    const huella = await crearHuella(String(d.password))
    // E92: con un correo sin cuenta se hace el mismo trabajo y se responde lo mismo.
    const noValido = () => errorValidacion({ token: 'El enlace para restablecer la contraseña no es válido o ya venció.' })
    if (!u) {
      for (let i = 0; i < 2; i++) await comprobarClave(String(d.token), HUELLA_FALSA)
      throw noValido()
    }
    await transaccion(async (tx) => {
      // El enlace puede ser de recuperación (60 minutos) o de primer acceso (72 horas).
      let valido = false
      for (const [tabla, minutos] of [['password_reset_tokens', config.recuperarMinutos], ['password_creation_tokens', config.crearClaveMinutos]] as const) {
        const f = await tx.una(`SELECT token, created_at FROM ${tabla} WHERE email = $1 FOR UPDATE`, [u.email])
        const coincide = await comprobarClave(String(d.token), f?.token ?? HUELLA_FALSA)
        if (f && coincide && Date.parse(f.created_at) + minutos * 60_000 > Date.now()) { valido = true; break }
      }
      if (!valido) throw noValido()
      await tx.ejecutar('UPDATE users SET password = $2, remember_token = NULL, updated_at = $3 WHERE id = $1', [u.id, huella, paraBase()])
      await cerrarTodas(u.id, 0, tx)
      for (const tabla of ['password_reset_tokens', 'password_creation_tokens']) await tx.ejecutar(`DELETE FROM ${tabla} WHERE email = $1`, [u.email])
      await registrar(tx, { accion: 'Creó una contraseña nueva con el enlace de correo', modulo: 'Seguridad', usuario: u, entidad: ['User', u.id], ip: r.ip })
    })
    return { message: 'Tu contraseña fue guardada. Ya puedes ingresar.' }
  }, { limite: 'publica' })

  privada('auth.logout', async ({ r, usuario, token }) => {
    await transaccion(async (tx) => {
      // V5: si cierra sesión el administrador, termina también su vista como otro usuario.
      if (!token.visto_por) await tx.ejecutar('DELETE FROM personal_access_tokens WHERE visto_por = $1', [usuario.id])
      await registrar(tx, { accion: 'Cerró sesión', modulo: 'Acceso', usuario, token, ip: r.ip })
      await cerrar(token.id, tx)
    })
    return { message: 'Sesión cerrada.' }
  })

  privada('auth.yo', async ({ usuario, token }) => datosUsuario(usuario, token))

  privada('ver-como.index', async ({ usuario, token }) => {
    exigirAdministrador(usuario, token)
    const usuarios = await base.filas(`SELECT u.id, u.name AS nombre, u.email AS correo, r.nombre AS rol, r.tipo,
        CASE WHEN u.comprador_id IS NOT NULL THEN c.razon_social ELSE f.razon_social END AS empresa
      FROM users u JOIN roles r ON r.id = u.rol_id
      LEFT JOIN compradores c ON c.id = u.comprador_id AND c.deleted_at IS NULL LEFT JOIN fabricantes f ON f.id = u.fabricante_id AND f.deleted_at IS NULL
      WHERE u.activo AND u.deleted_at IS NULL AND r.clave <> 'administrador' ORDER BY u.name`)
    return { usuarios, minutos: VER_COMO_MINUTOS }
  })

  privada('ver-como.iniciar', async ({ r, id, usuario: admin, token }) => {
    const otro = await usuarioPorId(id)
    if (!otro) throw new ErrorApi(404, 'El registro no existe.')
    exigirAdministrador(admin, token)
    if (esAdministrador(otro) || !otro.activo) throw errorValidacion({ usuario: 'Solo se puede ver como un usuario activo que no sea administrador.' })
    return transaccion(async (tx) => {
      await tx.ejecutar('DELETE FROM personal_access_tokens WHERE visto_por = $1', [admin.id])
      const nuevo = await crearToken(tx, otro.id, { nombre: 'ver-como', habilidad: 'acceso', minutos: VER_COMO_MINUTOS, r, vistoPor: admin.id })
      await registrar(tx, { accion: `Empezó a ver la plataforma como «${otro.name}» (${otro.email})`, modulo: 'Seguridad', usuario: admin, entidad: ['User', otro.id], ip: r.ip })
      return { token: nuevo }
    })
  })

  privada('ver-como.terminar', async ({ r, usuario, token }) => {
    if (token.visto_por) {
      const admin = await usuarioPorId(token.visto_por)
      await transaccion(async (tx) => {
        await registrar(tx, { accion: `Dejó de ver la plataforma como «${usuario.name}»`, modulo: 'Seguridad', usuario: admin!, entidad: ['User', usuario.id], ip: r.ip })
        await cerrar(token.id, tx)
      })
    }
    return { message: 'Volviste a tu cuenta.' }
  })
}

/** Entrega la sesión. Con `temporal`, termina el segundo paso: confirma la configuración si es la primera vez. */
async function concederAcceso(u: Usuario, r: FastifyRequest, temporal?: Token) {
  return transaccion(async (tx) => {
    if (temporal) {
      if (u.two_factor_confirmado_at === null) {
        await confirmar(tx, u)
        await registrar(tx, { accion: 'Configuró la verificación en dos pasos', modulo: 'Seguridad', usuario: u, entidad: ['User', u.id], ip: r.ip })
      }
      await cerrar(temporal.id, tx)
    }
    const token = await crearAcceso(tx, u, r)
    await registrar(tx, { accion: 'Ingresó al sistema', modulo: 'Acceso', usuario: u, entidad: ['User', u.id], ip: r.ip })
    return { token, usuario: await datosUsuario((await usuarioPorId(u.id, tx))!, undefined, tx) }
  })
}

async function enviarEnlace(u: Usuario): Promise<void> {
  const previo = await base.una('SELECT created_at FROM password_reset_tokens WHERE email = $1', [u.email])
  if (previo && Date.parse(previo.created_at) + 60_000 > Date.now()) return // uno por minuto
  const codigo = codigoEnlace()
  await base.ejecutar(`INSERT INTO password_reset_tokens (email, token, created_at) VALUES ($1, $2, $3)
    ON CONFLICT (email) DO UPDATE SET token = excluded.token, created_at = excluded.created_at`, [u.email, await crearHuella(codigo), paraBase()])
  await enviarCorreo({
    para: u.email, asunto: 'Recuperar contraseña', nombre: u.name, lineas: ['Recibimos una solicitud para crear una contraseña nueva.'],
    boton: { texto: 'Crear contraseña nueva', url: `${config.frontend[0]}/restablecer?${new URLSearchParams({ token: codigo, correo: u.email })}` },
    final: `El enlace vence en ${config.recuperarMinutos} minutos. Si no lo solicitaste, ignora este correo.`,
  })
}

function exigirAdministrador(u: Usuario, token: Token): void {
  if (!esAdministrador(u) || token.visto_por) throw new ErrorApi(403, 'Solo el administrador puede ver la plataforma como otro usuario.')
}

function motivoInactivo(u: Usuario): string {
  switch (u.empresa?.estado) {
    case 'Pendiente': case 'En revisión': case 'Invitado':
      return 'Tu solicitud está en evaluación por JCB. Te avisaremos por correo cuando tu cuenta esté activa.'
    case 'Suspendido': return 'Tu cuenta está suspendida. Comunícate con JCB.'
    case 'Rechazado': return 'Tu solicitud no fue aprobada. Comunícate con JCB.'
    default: return 'Tu usuario está desactivado. Comunícate con JCB.'
  }
}

async function datosUsuario(u: Usuario, token: Token | undefined, tx: Base = base) {
  const [privacidad, admin] = await Promise.all([
    tx.una("SELECT aceptado_at FROM consentimientos WHERE user_id = $1 AND documento = 'privacidad' AND version = $2", [u.id, contrato.privacidad.version]),
    token?.visto_por ? usuarioPorId(token.visto_por, tx) : undefined,
  ])
  return {
    id: u.id, nombre: u.name, correo: u.email,
    rol: u.rol && { clave: u.rol.clave, nombre: u.rol.nombre, tipo: u.rol.tipo },
    empresa: u.empresa,
    dos_pasos_activo: u.two_factor_confirmado_at !== null && !exceptuado(u),
    dos_pasos_obligatorio: dosPasosObligatorio(u),
    privacidad_aceptada_at: privacidad?.aceptado_at ?? null,
    inactividad_minutos: seg.inactividadMinutos,
    ver_como: token?.visto_por ? { administrador: admin?.name ?? null, vence_at: token.expires_at } : null,
    puede_ver_como: esAdministrador(u),
  }
}
