import contrato from '../contrato.json' with { type: 'json' }
import { base, transaccion } from '../base.ts'
import { registrar } from '../bitacora.ts'
import { crearHuella } from '../cifrado.ts'
import { claveCorrecta, exigirClave } from '../clave.ts'
import { config } from '../config.ts'
import { confirmar, desactivar, prepararConfiguracion, verificar } from '../dosPasos.ts'
import { ErrorApi, errorValidacion } from '../errores.ts'
import { eliminarCuenta, pendientes } from '../eliminarCuenta.ts'
import { FORMATO_WHATSAPP, normalizarNumero } from '../externos.ts'
import { paraBase } from '../fechas.ts'
import type { Contexto, creadorDeRutas } from '../ruta.ts'
import { activas, cerrarDe, cerrarTodas } from '../sesion.ts'
import { dosPasosObligatorio, esInterno } from '../usuario.ts'
import { aceptado, booleano, claveNueva, distinto, lista, maximo, obligatorio, texto, uno, validar, type Regla } from '../validar.ts'

const EVENTOS = Object.entries(contrato.eventos)

/** Mi cuenta y seguridad. */
export function rutasCuenta({ privada }: ReturnType<typeof creadorDeRutas>): void {
  /** Anota en la bitácora una acción sobre la propia cuenta, dentro de su transacción. */
  const anotar = (tx: Parameters<typeof registrar>[0], { r, usuario, token }: Contexto, accion: string, modulo = 'Mi cuenta') =>
    registrar(tx, { accion, modulo, usuario, token, entidad: ['User', usuario.id], ip: r.ip })
  const claveActual = (c: Contexto): Regla => async (v) => (await claveCorrecta(c, v) ? null : { clave: 'current_password' })

  privada('cuenta.perfil', async (c) => {
    const d = await validar(c.r.body, { nombre: [obligatorio, texto, maximo(160)] })
    await transaccion(async (tx) => {
      await tx.ejecutar('UPDATE users SET name = $2, updated_by = $1, updated_at = $3 WHERE id = $1', [c.usuario.id, d.nombre, paraBase()])
      await anotar(tx, { ...c, usuario: { ...c.usuario, name: String(d.nombre) } }, 'Actualizó su perfil')
    })
    return { message: 'Datos guardados.' }
  })

  privada('cuenta.preferencias', async ({ usuario }) => {
    const guardadas = new Map((await base.filas('SELECT evento, app, correo, whatsapp FROM preferencias_notificacion WHERE user_id = $1', [usuario.id])).map((p) => [p.evento, p]))
    return EVENTOS.map(([evento, etiqueta]) => {
      const p = guardadas.get(evento)
      return { evento, etiqueta, app: p?.app ?? true, correo: p?.correo ?? true, whatsapp: p?.whatsapp ?? false }
    })
  })

  privada('cuenta.preferencias.guardar', async ({ r, usuario }) => {
    const d = await validar(r.body, { preferencias: [obligatorio, lista, maximo(100)] })
    const filas = Object.values(d.preferencias as object) as Record<string, unknown>[]
    const errores: Record<string, string[]> = {}
    for (const [i, p] of filas.entries()) {
      const reglas: Record<string, Regla[]> = { evento: [obligatorio, uno(EVENTOS.map(([e]) => e))], app: [obligatorio, booleano], correo: [obligatorio, booleano], whatsapp: [booleano] }
      const nombres = Object.fromEntries(Object.keys(reglas).map((k) => [k, `preferencias.${i}.${k}`]))
      await validar(p, reglas, { nombres }).catch((e: ErrorApi) => {
        if (!e.cuerpo?.errors) throw e
        for (const [k, v] of Object.entries(e.cuerpo.errors as Record<string, string[]>)) errores[`preferencias.${i}.${k}`] = v
      })
    }
    if (Object.keys(errores).length) throw errorValidacion(errores)
    const si = (v: unknown) => [true, 1, '1'].includes(v as never)
    await transaccion(async (tx) => {
      for (const p of filas) {
        await tx.ejecutar(`INSERT INTO preferencias_notificacion (user_id, evento, app, correo, whatsapp, created_at, updated_at) VALUES ($1, $2, $3, $4, COALESCE($5, false), $6, $6)
          ON CONFLICT (user_id, evento) DO UPDATE SET app = excluded.app, correo = excluded.correo, whatsapp = COALESCE($5, preferencias_notificacion.whatsapp), updated_at = excluded.updated_at`,
        [usuario.id, p.evento, si(p.app), si(p.correo), 'whatsapp' in p ? si(p.whatsapp) : null, paraBase()])
      }
    })
    return { message: 'Preferencias guardadas.' }
  })

  privada('cuenta.whatsapp', async ({ usuario }) => ({
    numero: usuario.whatsapp, aceptado_at: usuario.whatsapp_aceptado_at, activo: config.whatsappModo !== 'apagado', prueba: config.whatsappModo === 'prueba',
  }))
  privada('cuenta.whatsapp.aceptar', async (c) => {
    const d = await validar(c.r.body, { numero: [obligatorio, texto, maximo(25)], acepto: [aceptado] },
      { mensajes: { 'acepto.accepted': 'Debes aceptar recibir mensajes por WhatsApp.' }, nombres: { numero: 'número de WhatsApp' } })
    const numero = normalizarNumero(d.numero)
    if (!FORMATO_WHATSAPP.test(numero)) throw errorValidacion({ numero: 'Escribe el número con el código de país, por ejemplo +58 412 1234567.' })
    const ahora = paraBase()
    await transaccion(async (tx) => {
      await tx.ejecutar('UPDATE users SET whatsapp = $2, whatsapp_aceptado_at = $3, updated_at = $3 WHERE id = $1', [c.usuario.id, numero, ahora])
      await tx.ejecutar(`INSERT INTO consentimientos (user_id, documento, version, aceptado_at, ip, created_at, updated_at) VALUES ($1, 'whatsapp', $2, $3, $4, $3, $3)
        ON CONFLICT (user_id, documento, version) DO UPDATE SET aceptado_at = excluded.aceptado_at, ip = excluded.ip, updated_at = excluded.updated_at`, [c.usuario.id, numero, ahora, c.r.ip])
      await anotar(tx, c, 'Aceptó recibir avisos por WhatsApp')
    })
    return { message: 'Listo: recibirás por WhatsApp los avisos que elijas.' }
  })
  privada('cuenta.whatsapp.retirar', async (c) => {
    await transaccion(async (tx) => {
      await tx.ejecutar('UPDATE users SET whatsapp = NULL, whatsapp_aceptado_at = NULL, updated_at = $2 WHERE id = $1', [c.usuario.id, paraBase()])
      await anotar(tx, c, 'Dejó de recibir avisos por WhatsApp')
    })
    return { message: 'Ya no recibirás avisos por WhatsApp.' }
  })

  privada('cuenta.password', async (c) => {
    const d = await validar(c.r.body, { password_actual: [obligatorio, claveActual(c)], password: [...claveNueva, distinto('password_actual')] },
      { clave: 'password', mensajes: { 'password.different': 'La nueva contraseña debe ser distinta de la actual.' } })
    const huella = await crearHuella(String(d.password))
    await transaccion(async (tx) => {
      await tx.ejecutar('UPDATE users SET password = $2, updated_by = $1, updated_at = $3 WHERE id = $1', [c.usuario.id, huella, paraBase()])
      await cerrarTodas(c.usuario.id, c.token.id, tx)
      await anotar(tx, c, 'Cambió su contraseña', 'Seguridad')
    })
    return { message: 'Contraseña actualizada. Se cerraron tus otras sesiones.' }
  })

  privada('cuenta.sesiones', async ({ usuario, token }) => activas(usuario.id, token.id))
  privada('cuenta.sesiones.cerrar', async (c) => {
    if (c.id === c.token.id) throw errorValidacion({ id: 'Para cerrar esta sesión usa «Cerrar sesión».' })
    await transaccion(async (tx) => {
      if (!(await cerrarDe(c.usuario.id, c.id, tx))) throw new ErrorApi(404, 'La sesión no existe.')
      await anotar(tx, c, 'Cerró una sesión activa', 'Seguridad')
    })
    return { message: 'Sesión cerrada.' }
  })

  privada('cuenta.dos-pasos.iniciar', async (c) => {
    const { usuario } = c
    if (usuario.two_factor_confirmado_at) throw errorValidacion({ codigo: 'La verificación en dos pasos ya está activa.' })
    // E93: quien activa los dos pasos decide quién entra después.
    await exigirClave(c, 'Para activar la verificación en dos pasos escribe tu contraseña actual.')
    return prepararConfiguracion(usuario)
  })
  privada('cuenta.dos-pasos.confirmar', async (c) => {
    const d = await validar(c.r.body, { codigo: [obligatorio, texto] })
    if (!(await verificar(c.usuario, String(d.codigo)))) throw errorValidacion({ codigo: 'El código no es correcto o ya venció.' })
    await transaccion(async (tx) => { await confirmar(tx, c.usuario); await anotar(tx, c, 'Activó la verificación en dos pasos', 'Seguridad') })
    return { message: 'Verificación en dos pasos activada.' }
  })
  privada('cuenta.dos-pasos.desactivar', async (c) => {
    await validar(c.r.body, { password: [obligatorio, claveActual(c)] })
    if (dosPasosObligatorio(c.usuario)) throw errorValidacion({ password: 'La verificación en dos pasos es obligatoria para el personal de JCB.' })
    await transaccion(async (tx) => { await desactivar(tx, c.usuario); await anotar(tx, c, 'Desactivó la verificación en dos pasos', 'Seguridad') })
    return { message: 'Verificación en dos pasos desactivada.' }
  })

  const aceptadaAt = async (id: number) => (await base.una("SELECT aceptado_at FROM consentimientos WHERE user_id = $1 AND documento = 'privacidad' AND version = $2",
    [id, contrato.privacidad.version]))?.aceptado_at ?? null
  privada('cuenta.privacidad', async ({ usuario }) => ({ ...contrato.privacidad, aceptado_at: await aceptadaAt(usuario.id) }))
  privada('cuenta.privacidad.aceptar', async (c) => {
    await transaccion(async (tx) => {
      const nuevo = await tx.ejecutar(`INSERT INTO consentimientos (user_id, documento, version, aceptado_at, ip, created_at, updated_at) VALUES ($1, 'privacidad', $2, $3, $4, $3, $3)
        ON CONFLICT (user_id, documento, version) DO NOTHING`, [c.usuario.id, contrato.privacidad.version, paraBase(), c.r.ip])
      if (nuevo) await registrar(tx, { accion: `Aceptó la política de privacidad (versión ${contrato.privacidad.version})`, modulo: 'Mi cuenta', usuario: c.usuario, token: c.token, entidad: ['User', c.usuario.id], ip: c.r.ip })
    })
    return { message: 'Política de privacidad aceptada.', aceptado_at: await aceptadaAt(c.usuario.id) }
  })

  /** P-79: qué falta cerrar antes de eliminar la cuenta. */
  privada('cuenta.eliminar.estado', async ({ usuario }) => {
    const lista = await pendientes(usuario)
    return { puede: !lista.length, pendientes: lista }
  })
  privada('cuenta.eliminar', async (c) => {
    const escribe = 'Escribe ELIMINAR para confirmar.'
    await validar(c.r.body, { password: [obligatorio, claveActual(c)], confirmacion: [obligatorio, texto, uno(['ELIMINAR'])] },
      { mensajes: { 'password.current_password': 'La contraseña no es correcta.', 'confirmacion.in': escribe, 'confirmacion.required': escribe } })
    if (esInterno(c.usuario)) throw errorValidacion({ password: 'La cuenta del personal de JCB la da de baja el administrador.' })
    await transaccion((tx) => eliminarCuenta(tx, c))
    return { message: 'Tu cuenta fue eliminada. Se cerraron todas tus sesiones.' }
  })
}
