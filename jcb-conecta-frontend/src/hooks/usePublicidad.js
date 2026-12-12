import toast from 'react-hot-toast'
import * as api from '../services/publicidad'
import { abrirVoucher } from '../services/membresias'
import { mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

const accion = (recargar) => async (fn) => {
  try { toast.success((await fn()).message); recargar(); return true } catch (e) { toast.error(mensajeError(e)); return false }
}

/** Publicidad (JCB): contrataciones por aprobar, espacios y orden de exposición (F2-5). */
export default function usePublicidad() {
  const r = useRecurso(api.listarPublicidad)
  const hacer = accion(r.recargar)
  return {
    ...r,
    aprobar: (id) => hacer(() => api.aprobarPublicidad(id)),
    rechazar: (id, nota) => hacer(() => api.rechazarPublicidad(id, nota)),
    ordenar: (id, orden) => hacer(() => api.ordenarPublicidad(id, orden)),
    guardarEspacio: async (id, datos) => { const x = await api.actualizarEspacio(id, datos); toast.success(x.message); r.recargar() },
    verVoucher: (c) => abrirVoucher(c).catch((e) => toast.error(mensajeError(e))),
  }
}

/** Mi publicidad (fabricante): contratar un espacio y ver sus contrataciones. */
export function useMiPublicidad() {
  const r = useRecurso(api.miPublicidad)
  return {
    ...r,
    calcular: api.calcularPublicidad,
    solicitar: async (datos) => { const x = await api.solicitarPublicidad(datos); toast.success(x.message); r.recargar() },
    cancelar: (id) => accion(r.recargar)(() => api.cancelarPublicidad(id)),
    verVoucher: (c) => abrirVoucher(c).catch((e) => toast.error(mensajeError(e))),
  }
}
