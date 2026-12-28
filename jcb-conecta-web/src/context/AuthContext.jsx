import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import * as authApi from '../services/auth'
import { terminarVerComo } from '../hooks/useVerComo'
import { borrarToken, borrarTokenVerComo, guardarToken, leerToken, viendoComo } from '../utils/almacenSesion'

const AuthContext = createContext(null)
const EVENTOS_ACTIVIDAD = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart']

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null)
  const [cargando, setCargando] = useState(true)
  const ultimaActividad = useRef(0)

  const limpiar = useCallback((mensaje) => {
    // V5: si lo que terminó es la vista como otro usuario, se vuelve a la sesión del administrador.
    if (viendoComo()) { borrarTokenVerComo(); window.location.assign('/'); return }
    borrarToken()
    setUsuario(null)
    if (mensaje) toast.error(mensaje, { id: 'sesion' })
  }, [])

  // Recuperar la sesión guardada al abrir la aplicación.
  useEffect(() => {
    // La página llega armada del servidor, que no conoce la sesión: se revisa aquí.
    if (!leerToken()) { setCargando(false); return }
    authApi.yo().then(setUsuario).catch(() => { if (viendoComo()) limpiar(); else borrarToken() }).finally(() => setCargando(false))
  }, [limpiar])

  // El interceptor de axios avisa cuando la API responde 401.
  useEffect(() => {
    const alFinalizar = (e) => limpiar(e.detail || 'Tu sesión terminó. Ingresa de nuevo.')
    window.addEventListener('sesion-finalizada', alFinalizar)
    return () => window.removeEventListener('sesion-finalizada', alFinalizar)
  }, [limpiar])

  // Cierre por inactividad en el navegador (la API también lo aplica).
  useEffect(() => {
    if (!usuario) return undefined
    const marcar = () => { ultimaActividad.current = Date.now() }
    marcar()
    EVENTOS_ACTIVIDAD.forEach((ev) => window.addEventListener(ev, marcar, { passive: true }))
    const limiteMs = (usuario.inactividad_minutos ?? 30) * 60 * 1000
    const intervalo = setInterval(() => {
      if (Date.now() - ultimaActividad.current > limiteMs) {
        // E91: se borra el token después de avisar a la API, que lo necesita para cerrar la sesión. Sin red, se espera 5 segundos.
        clearInterval(intervalo)
        Promise.race([authApi.salir(), new Promise((listo) => { setTimeout(listo, 5000) })]).catch(() => {})
          .finally(() => limpiar('Tu sesión se cerró por inactividad. Ingresa de nuevo.'))
      }
    }, 30000)
    return () => {
      EVENTOS_ACTIVIDAD.forEach((ev) => window.removeEventListener(ev, marcar))
      clearInterval(intervalo)
    }
  }, [usuario, limpiar])

  const completarIngreso = useCallback((respuesta, mantener) => {
    guardarToken(respuesta.token, mantener)
    ultimaActividad.current = Date.now()
    setUsuario(respuesta.usuario)
    return { paso: 'listo' }
  }, [])

  /** Primer paso. Devuelve { paso: 'listo' } o { paso: 'dos-pasos', ... } si falta el código. */
  const ingresar = useCallback(async (correo, password, mantener) => {
    const r = await authApi.ingresar(correo, password)
    if (r.requiere_dos_pasos) return { paso: 'dos-pasos', ...r }
    return completarIngreso(r, mantener)
  }, [completarIngreso])

  const verificarDosPasos = useCallback(async (tokenTemporal, codigo, mantener) => {
    const r = await authApi.verificarDosPasos(tokenTemporal, codigo)
    return completarIngreso(r, mantener)
  }, [completarIngreso])

  const salir = useCallback(async () => {
    if (viendoComo()) { await terminarVerComo(); return }
    try { await authApi.salir() } catch { /* la sesión puede haber vencido */ }
    limpiar()
  }, [limpiar])

  const refrescarUsuario = useCallback(async () => setUsuario(await authApi.yo()), [])

  // La API ya cerró la sesión (por ejemplo, al eliminar la cuenta): solo se limpia en el navegador.
  const olvidarSesion = useCallback(() => limpiar(), [limpiar])

  const valor = useMemo(() => ({ usuario, cargando, ingresar, verificarDosPasos, salir, refrescarUsuario, olvidarSesion }),
    [usuario, cargando, ingresar, verificarDosPasos, salir, refrescarUsuario, olvidarSesion])

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return ctx
}
