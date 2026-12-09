import { useCallback } from 'react'
import toast from 'react-hot-toast'
import * as equipoApi from '../services/equipo'
import { mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

const SIN_DATOS = [] // referencia estable mientras carga (la lista se filtra con useFiltrosLista)

/** Datos y acciones de Equipo y permisos. */
export default function useEquipo() {
  const lista = useRecurso(equipoApi.listarEquipo)
  const matriz = useRecurso(equipoApi.obtenerMatrizPermisos)

  // Avisa y recarga el recurso afectado: la lista de usuarios o la matriz de permisos.
  const ejecutar = useCallback(async (accion, recurso = lista) => {
    try {
      const r = await accion()
      toast.success(r.message)
      await recurso.recargar()
      return true
    } catch (e) {
      toast.error(mensajeError(e))
      return false
    }
  }, [lista])

  return {
    usuarios: lista.datos?.usuarios ?? SIN_DATOS,
    roles: lista.datos?.roles ?? SIN_DATOS,
    matriz: matriz.datos,
    cargando: lista.cargando,
    error: lista.error ?? matriz.error,
    recargar: () => { lista.recargar(); matriz.recargar() },
    cambiarRol: (id, rolId) => ejecutar(() => equipoApi.actualizarUsuario(id, { rol_id: rolId })),
    cambiarEstado: (id, activo) => ejecutar(() => equipoApi.actualizarUsuario(id, { activo })),
    reenviarAcceso: (id) => ejecutar(() => equipoApi.reenviarAcceso(id)),
    cambiarNivel: (rolId, modulo, nivel) => ejecutar(() => equipoApi.guardarPermiso(rolId, modulo, nivel), matriz),
    agregar: (datos) => equipoApi.agregarUsuario(datos).then(async (r) => { toast.success(r.message); await lista.recargar(); return r }),
  }
}
