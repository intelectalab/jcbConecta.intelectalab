import toast from 'react-hot-toast'
import { guardarImpuesto, listarImpuestos } from '../services/configuracion'
import useRecurso from './useRecurso'

/** Impuestos por país (V9). guardar lanza el error para que el formulario lo muestre por campo. */
export default function useImpuestos() {
  const lista = useRecurso(listarImpuestos)
  return { lista, guardar: async (id, datos) => { const r = await guardarImpuesto(id, datos); toast.success(r.message); lista.recargar() } }
}
