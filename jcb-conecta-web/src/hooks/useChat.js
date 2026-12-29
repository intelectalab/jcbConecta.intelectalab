import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import * as api from '../services/chat'
import { mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

const INTERVALO_MS = 10000

/** Conversaciones del usuario y la conversación abierta (se actualiza cada 10 s). elegido: la que dice la dirección, o null para la primera. */
export default function useChat(elegido) {
  const hilos = useRecurso(api.listarHilos)
  const activo = elegido ?? hilos.datos?.[0]?.id ?? null
  // Conversación cargada: { id, datos, error }. Solo vale si es la conversación activa.
  const [carga, setCarga] = useState({ id: null, datos: null, error: null })

  // E34: si la conversación no carga, se muestra el error con "Reintentar" en lugar de quedar cargando.
  // Un error al actualizar conserva lo que ya se veía.
  const cargarHilo = useCallback(() => {
    if (!activo) return Promise.resolve()
    return api.obtenerHilo(activo).then((h) => setCarga({ id: activo, datos: h, error: null }))
      .catch((e) => setCarga((c) => ({ id: activo, datos: c.id === activo ? c.datos : null, error: mensajeError(e) })))
  }, [activo])

  useEffect(() => {
    if (!activo) return undefined
    cargarHilo()
    const t = setInterval(cargarHilo, INTERVALO_MS)
    return () => clearInterval(t)
  }, [activo, cargarHilo])

  /** Envía el mensaje. Si falla avisa y relanza el error, para que la pantalla conserve el texto (E16). */
  const enviar = async (texto) => {
    let r
    try {
      r = await api.enviarMensaje(activo, texto)
    } catch (e) {
      toast.error(mensajeError(e))
      throw e
    }
    if (r.retenido) toast.error(r.message, { duration: 6000 })
    await cargarHilo()
    hilos.recargar()
  }

  const apelar = async (id, motivo) => {
    try { toast.success((await api.apelarMensaje(id, motivo)).message); await cargarHilo(); return true } catch (e) { toast.error(mensajeError(e)); return false }
  }

  const vigente = carga.id === activo
  return { hilos, activo, elegido, hilo: vigente ? carga.datos : null,
    errorHilo: vigente ? carga.error : null, recargarHilo: cargarHilo, enviar, apelar }
}

/**
 * Aviso antes de enviar: la API revisa el texto con el mismo filtro que retiene, cuando la persona deja de escribir.
 * Devuelve { motivo, limpio } solo si vale para el texto actual. Si no responde, no se avisa: al enviar se retiene igual.
 */
export function useAvisoContacto(texto) {
  const [r, setR] = useState(null) // { texto, motivo, limpio }
  const limpio = texto.trim()
  useEffect(() => {
    if (limpio.length < 6) return undefined
    let vigente = true
    const t = setTimeout(() => { api.revisarTexto(limpio).then((x) => vigente && setR({ texto: limpio, ...x })).catch(() => {}) }, 500)
    return () => { vigente = false; clearTimeout(t) }
  }, [limpio])
  return r?.texto === limpio && r.motivo ? r : null
}

/** Revisión del chat (JCB): mensajes retenidos, apelaciones y conversaciones en supervisión. */
export function useRevisionChat() {
  const r = useRecurso(api.obtenerRevision)
  const [hilo, setHilo] = useState(null)
  const ejecutar = async (fn) => {
    try { toast.success((await fn()).message); r.recargar() } catch (e) { toast.error(mensajeError(e)) }
  }
  return {
    ...r, hilo,
    verHilo: (id) => api.hiloSupervision(id).then(setHilo).catch((e) => toast.error(mensajeError(e))),
    cerrarHilo: () => setHilo(null),
    revisarMensaje: (id, aprobar) => ejecutar(() => api.revisarMensaje(id, aprobar)),
    resolverApelacion: (id, aceptar) => ejecutar(() => api.resolverApelacion(id, aceptar)),
  }
}
