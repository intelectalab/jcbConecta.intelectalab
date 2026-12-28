import { useCallback } from 'react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import * as cuentaApi from '../services/cuenta'
import { abrirTicket } from '../services/paneles'
import { erroresCampos, mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

/** Preferencias de notificación (se guardan al cambiar cada interruptor). */
export function usePreferencias() {
  const r = useRecurso(cuentaApi.obtenerPreferencias)
  const cambiar = useCallback(async (evento, canal, valor) => {
    const anteriores = r.datos
    const nuevas = r.datos.map((p) => (p.evento === evento ? { ...p, [canal]: valor } : p))
    r.setDatos(nuevas)
    try { await cuentaApi.guardarPreferencias(nuevas.map(({ evento: e, app, correo, whatsapp }) => ({ evento: e, app, correo, whatsapp }))) } catch (e) {
      r.setDatos(anteriores); toast.error(mensajeError(e))
    }
  }, [r])
  return { ...r, cambiar }
}

/** WhatsApp (F2-6, D-20): número del usuario y su aceptación. aceptar lanza el error para mostrarlo en el campo. */
export function useWhatsapp() {
  const r = useRecurso(cuentaApi.obtenerWhatsapp)
  return {
    ...r,
    aceptar: async (numero) => { const x = await cuentaApi.aceptarWhatsapp(numero); toast.success(x.message); r.recargar() },
    retirar: async () => { try { toast.success((await cuentaApi.retirarWhatsapp()).message); r.recargar() } catch (e) { toast.error(mensajeError(e)) } },
  }
}

export function useSesiones() {
  const r = useRecurso(cuentaApi.obtenerSesiones)
  const cerrar = useCallback(async (id) => {
    try { toast.success((await cuentaApi.cerrarSesionRemota(id)).message); r.recargar() } catch (e) { toast.error(mensajeError(e)) }
  }, [r])
  return { ...r, cerrar }
}

export function usePrivacidad() {
  const { refrescarUsuario } = useAuth()
  const r = useRecurso(cuentaApi.obtenerPrivacidad)
  const aceptar = useCallback(async () => {
    try { toast.success((await cuentaApi.aceptarPrivacidad()).message); r.recargar(); refrescarUsuario() } catch (e) { toast.error(mensajeError(e)) }
  }, [r, refrescarUsuario])
  // E18: "Solicitar mis datos" abre un ticket de soporte con un asunto fijo.
  const solicitarDatos = useCallback(async () => {
    try {
      const t = await abrirTicket({ asunto: 'Solicitud de mis datos personales', mensaje: 'Solicito una copia de los datos personales que la plataforma guarda sobre mí y mi empresa.' })
      toast.success(t.message)
    } catch (e) { toast.error(mensajeError(e)) }
  }, [])
  return { ...r, aceptar, solicitarDatos }
}

/** Acción de un formulario de la cuenta: si falla avisa y devuelve los errores por campo. Devuelve { ok, errores, respuesta }. */
async function formulario(fn) {
  try { return { ok: true, errores: {}, respuesta: await fn() } } catch (e) { toast.error(mensajeError(e)); return { ok: false, errores: erroresCampos(e) } }
}

const avisar = (r) => { toast.success(r.message); return r }

/** Datos del usuario: guarda el nombre y actualiza la sesión. */
export function usePerfilUsuario() {
  const { refrescarUsuario } = useAuth()
  const guardar = (nombre) => formulario(async () => { avisar(await cuentaApi.actualizarPerfil(nombre)); await refrescarUsuario() })
  return { guardar }
}

/** Cambio de contraseña del usuario. */
export function useCambiarContrasena() {
  return { cambiar: (datos) => formulario(async () => avisar(await cuentaApi.cambiarPassword(datos))) }
}

/**
 * Verificación en dos pasos: iniciar devuelve la clave a registrar en la app; confirmar y desactivar avisan,
 * llaman a alTerminar (para cerrar la ventana) y actualizan la sesión.
 */
export function useDosPasos() {
  const { refrescarUsuario } = useAuth()
  return {
    iniciar: (clave) => formulario(() => cuentaApi.iniciarDosPasos(clave)),
    confirmar: (codigo, alTerminar) => formulario(async () => { avisar(await cuentaApi.confirmarDosPasos(codigo)); alTerminar?.(); await refrescarUsuario() }),
    desactivar: (password, alTerminar) => formulario(async () => { avisar(await cuentaApi.desactivarDosPasos(password)); alTerminar?.(); await refrescarUsuario() }),
  }
}

/** P-79: lo que falta cerrar antes de eliminar la cuenta y la eliminación (al terminar cierra la sesión). */
export function useEliminarCuenta() {
  const { olvidarSesion } = useAuth()
  const r = useRecurso(cuentaApi.estadoEliminacion)
  const eliminar = (password, confirmacion) => formulario(async () => {
    const respuesta = avisar(await cuentaApi.eliminarCuenta(password, confirmacion))
    olvidarSesion()
    return respuesta
  })
  return { ...r, eliminar }
}

/** P-80: política de privacidad completa (pública). */
export function usePoliticaPrivacidad() {
  return useRecurso(cuentaApi.obtenerPoliticaPublica)
}
