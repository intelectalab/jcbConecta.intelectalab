import { useState } from 'react'
import toast from 'react-hot-toast'
import * as api from '../services/empresas'
import { mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

export default function useFabricantes() {
  const [estado, setEstado] = useState('')
  const recurso = useRecurso(() => api.listarFabricantes(estado), [estado])

  const ejecutar = async (accion) => {
    try { toast.success((await accion()).message); await recurso.recargar(); return true } catch (e) { toast.error(mensajeError(e)); return false }
  }

  return {
    ...recurso, estado, setEstado,
    accion: (id, a) => ejecutar(() => api.accionFabricante(id, a)),
    cambiarPlan: (id, planId) => ejecutar(() => api.planFabricante(id, planId)),
    invitar: async (datos) => { const r = await api.invitarFabricante(datos); toast.success(r.message); await recurso.recargar(); return r },
  }
}
