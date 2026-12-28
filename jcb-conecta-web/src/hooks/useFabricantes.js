import toast from 'react-hot-toast'
import * as api from '../services/empresas'
import { erroresCampos, mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

/** Fabricantes (JCB): lista completa (se filtra en el navegador), acciones de estado, plan e invitación. */
export default function useFabricantes() {
  const recurso = useRecurso(() => api.listarFabricantes())

  const ejecutar = async (accion) => {
    try { toast.success((await accion()).message); await recurso.recargar(); return true } catch (e) { toast.error(mensajeError(e)); return false }
  }

  return {
    ...recurso,
    accion: (id, a) => ejecutar(() => api.accionFabricante(id, a)),
    /** Devuelve los errores por campo; vacío si se guardó. */
    cambiarPlan: async (id, datos) => {
      try { toast.success((await api.planFabricante(id, datos)).message); await recurso.recargar(); return null } catch (e) { toast.error(mensajeError(e)); return erroresCampos(e) }
    },
    invitar: async (datos) => { const r = await api.invitarFabricante(datos); toast.success(r.message); await recurso.recargar(); return r },
  }
}
