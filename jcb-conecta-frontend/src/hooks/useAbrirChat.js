import { useCallback } from 'react'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import { abrirHilo } from '../services/chat'
import { mensajeError } from '../utils/errores'

/** Abre (o reutiliza) una conversación y lleva al Chat protegido. datos: { fabricante_id } o { cotizacion_id }. */
export default function useAbrirChat() {
  const navegar = useNavigate()
  return useCallback(async (datos) => {
    try { const r = await abrirHilo(datos); navegar(`/chat?hilo=${r.id}`) } catch (e) { toast.error(mensajeError(e)) }
  }, [navegar])
}
