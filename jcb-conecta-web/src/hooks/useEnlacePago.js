import { useState } from 'react'
import { enviarPago, obtenerPago } from '../services/enlacePago'
import { erroresCampos, mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

/** Página pública de pago: datos del enlace y envío del voucher. */
export default function useEnlacePago(token) {
  const enlace = useRecurso(() => obtenerPago(token), [token])
  const [estado, setEstado] = useState({ errores: {}, mensaje: null, enviando: false, listo: null })
  const pagar = async (datos) => {
    setEstado({ errores: {}, mensaje: null, enviando: true, listo: null })
    try {
      const r = await enviarPago(token, datos)
      setEstado({ errores: {}, mensaje: null, enviando: false, listo: r.message })
    } catch (e) { setEstado({ errores: erroresCampos(e), mensaje: mensajeError(e), enviando: false, listo: null }) }
  }
  return { enlace, pagar, ...estado }
}
