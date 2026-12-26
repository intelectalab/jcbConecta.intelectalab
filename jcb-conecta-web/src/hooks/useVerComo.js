import toast from 'react-hot-toast'
import * as authApi from '../services/auth'
import { borrarTokenVerComo, guardarTokenVerComo } from '../utils/almacenSesion'
import { mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

/** Usuarios que el administrador puede ver (V5). activo: carga la lista solo con la ventana abierta. */
export const useUsuariosVerComo = (activo) => useRecurso(() => (activo ? authApi.usuariosVerComo() : Promise.resolve(null)), [activo])

/**
 * Empezar y terminar de «ver como». La aplicación se recarga desde el inicio: así no queda en pantalla nada de la
 * otra cuenta. La vista vive solo en esta pestaña; la sesión del administrador no se toca.
 */
export async function empezarVerComo(id) {
  try {
    guardarTokenVerComo((await authApi.empezarVerComo(id)).token)
    window.location.assign('/')
  } catch (e) { toast.error(mensajeError(e)) }
}

export async function terminarVerComo() {
  try { await authApi.terminarVerComo() } catch { /* la vista puede haber vencido */ }
  borrarTokenVerComo()
  window.location.assign('/')
}
