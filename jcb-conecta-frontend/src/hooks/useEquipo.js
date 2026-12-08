import { useCallback } from 'react'
import toast from 'react-hot-toast'
import * as equipoApi from '../services/equipo'
import { mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

/** Datos y acciones de Equipo y permisos. */
export default function useEquipo() {
  const lista = useRecurso(equipoApi.listarEquipo)
  const matriz = useRecurso(equipoApi.obtenerMatrizPermisos)

  const ejecutar = useCallback(async (accion) => {
    try {
      const r = await accion()
      toast.success(r.message)
      await lista.recargar()
      return true
    } catch (e) {
      toast.error(mensajeError(e))
      return false
    }
  }, [lista])

  return {
    usuarios: lista.datos?.usuarios ?? [],
    roles: lista.datos?.roles ?? [],
    matriz: matriz.datos,
    cargando: lista.cargando,
    error: lista.error ?? matriz.error,
    recargar: () => { lista.recargar(); matriz.recargar() },
    cambiarRol: (id, rolId) => ejecutar(() => equipoApi.actualizarUsuario(id, { rol_id: rolId })),
    cambiarEstado: (id, activo) => ejecutar(() => equipoApi.actualizarUsuario(id, { activo })),
    reenviarAcceso: (id) => ejecutar(() => equipoApi.reenviarAcceso(id)),
    cambiarNivel: async (rolId, modulo, nivel) => {
      try {
        const r = await equipoApi.guardarPermiso(rolId, modulo, nivel)
        toast.success(r.message)
      } catch (e) { toast.error(mensajeError(e)) }
      await matriz.recargar()
    },
    agregar: (datos) => equipoApi.agregarUsuario(datos).then(async (r) => { toast.success(r.message); await lista.recargar(); return r }),
  }
}
