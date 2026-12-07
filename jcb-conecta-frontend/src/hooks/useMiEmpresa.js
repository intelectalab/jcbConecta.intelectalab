import { useState } from 'react'
import toast from 'react-hot-toast'
import * as api from '../services/miEmpresa'
import { erroresCampos, mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

/** Subida de documentos de la propia empresa, con recarga de la vista que la usa. */
export function useSubirDocumento(alSubir) {
  const [subiendo, setSubiendo] = useState(false)
  const subir = async (clave, archivo) => {
    setSubiendo(true)
    try { toast.success((await api.subirDocumento(clave, archivo)).message); alSubir?.() } catch (e) { toast.error(mensajeError(e)) } finally { setSubiendo(false) }
  }
  return { subir, subiendo }
}

export function useVerificacion() {
  const r = useRecurso(api.obtenerVerificacion)
  return { ...r, ...useSubirDocumento(r.recargar) }
}

export function useMiEmpresa() {
  return useRecurso(api.obtenerMiEmpresa)
}

export function useDirecciones() {
  const r = useRecurso(api.listarDirecciones)
  const ejecutar = async (accion) => {
    try { toast.success((await accion()).message); r.recargar(); return true } catch (e) { toast.error(mensajeError(e)); throw e }
  }
  return { ...r, agregar: (d) => ejecutar(() => api.agregarDireccion(d)), principal: (id) => ejecutar(() => api.hacerPrincipal(id)).catch(() => {}) }
}

/** Guarda los datos editables de la propia empresa. Devuelve { ok, errores } para mostrar los errores por campo. */
export function useActualizarEmpresa() {
  const guardar = async (datos) => {
    try { toast.success((await api.actualizarMiEmpresa(datos)).message); return { ok: true, errores: {} } } catch (e) { toast.error(mensajeError(e)); return { ok: false, errores: erroresCampos(e) } }
  }
  return { guardar }
}
