import toast from 'react-hot-toast'
import * as api from '../services/membresias'
import { mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

/** Planes y solicitudes de cambio de plan (JCB). */
export default function useMembresias() {
  const planes = useRecurso(api.listarPlanes)
  const solicitudes = useRecurso(api.listarSolicitudesPlan)

  const resolver = async (accion) => {
    try { toast.success((await accion()).message); solicitudes.recargar(); return true } catch (e) { toast.error(mensajeError(e)); return false }
  }

  return {
    planes, solicitudes,
    guardarPlan: async (id, datos) => { const r = await api.actualizarPlan(id, datos); toast.success(r.message); planes.recargar() },
    aplicar: (id, referencia) => resolver(() => api.aplicarSolicitud(id, referencia)),
    rechazar: (id, nota) => resolver(() => api.rechazarSolicitud(id, nota)),
  }
}

/** Planes de membresía (solo lectura). */
export function usePlanes() {
  return useRecurso(api.listarPlanes)
}

/** Mi membresía: plan actual, planes disponibles y solicitud de cambio de plan. */
export function useMiMembresia() {
  const r = useRecurso(api.miMembresia)
  const solicitar = async (planId) => {
    try { toast.success((await api.solicitarPlan(planId)).message); r.recargar() } catch (e) { toast.error(mensajeError(e)) }
  }
  return { ...r, solicitar }
}
