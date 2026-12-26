import toast from 'react-hot-toast'
import * as api from '../services/catalogo'
import { mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

export default function useMisProductos() {
  const r = useRecurso(api.listarMisProductos)
  const ejecutar = async (accion) => {
    try { toast.success((await accion()).message); r.recargar() } catch (e) { toast.error(mensajeError(e)) }
  }
  return {
    ...r,
    obtener: api.obtenerMiProducto,
    guardar: async (id, fd) => { const res = await api.guardarProducto(id, fd); toast.success(res.message); r.recargar() },
    pausa: (id) => ejecutar(() => api.alternarPausa(id)),
    eliminar: (id) => ejecutar(() => api.eliminarProducto(id)),
  }
}
