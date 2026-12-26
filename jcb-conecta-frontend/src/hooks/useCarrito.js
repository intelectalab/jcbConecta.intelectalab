import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import * as api from '../services/carrito'
import { erroresCampos, mensajeError } from '../utils/errores'
import { pedirContadores } from './useContadores'
import useRecurso from './useRecurso'

/** Mi carrito (V7): productos por cotizar y su envío a los fabricantes. */
export default function useCarrito() {
  const lista = useRecurso(api.obtenerCarrito)
  const navegar = useNavigate()

  /** Devuelve null si salió bien o el mensaje de error, para mostrarlo junto al producto. */
  const ejecutar = async (fn, avisar = false) => {
    try {
      const r = await fn()
      if (avisar) toast.success(r.message)
      await lista.recargar()
      pedirContadores()
      return null
    } catch (e) { return mensajeError(e) }
  }

  return {
    lista,
    cambiar: (id, datos) => ejecutar(() => api.cambiarItem(id, datos)),
    quitar: async (id) => { const error = await ejecutar(() => api.quitarItem(id), true); if (error) toast.error(error) },
    /** Envía los productos elegidos. Devuelve { errores } por campo si la API los rechaza. */
    enviar: async (datos) => {
      try {
        const r = await api.enviarCarrito(datos)
        toast.success(r.message)
        pedirContadores()
        if (r.cotizaciones.length === 1) navegar(`/mis-cotizaciones?abrir=${r.cotizaciones[0].id}`)
        else navegar('/mis-cotizaciones')
        return { errores: {} }
      } catch (e) { return { errores: erroresCampos(e), mensaje: mensajeError(e) } }
    },
  }
}

/** Agregar un producto desde su ficha. Devuelve { ok, errores }. */
export function useAgregarAlCarrito() {
  return async (datos) => {
    try {
      const r = await api.agregarAlCarrito(datos)
      toast.success(r.message)
      pedirContadores()
      return { ok: true, errores: {} }
    } catch (e) { return { ok: false, errores: erroresCampos(e), mensaje: mensajeError(e) } }
  }
}
