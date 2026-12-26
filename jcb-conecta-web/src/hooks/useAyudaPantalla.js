import { useCallback } from 'react'
import toast from 'react-hot-toast'
import { ayudaDe } from '../ayuda'
import { useAuth } from '../context/AuthContext'
import { abrirTicket } from '../services/paneles'
import { erroresCampos, mensajeError } from '../utils/errores'
import { useRutaModulo } from './useRutas'

/**
 * Autoayuda de la pantalla actual: contenido según el tipo de usuario y contacto con soporte.
 * Las empresas abren un ticket desde el panel; los usuarios de JCB consultan al administrador.
 */
export default function useAyudaPantalla(clave) {
  const { usuario } = useAuth()
  const tipo = usuario?.empresa?.tipo ?? 'jcb'
  const rutaAyuda = useRutaModulo('ayuda')
  const enviar = useCallback(async (asunto, mensaje) => {
    try {
      const r = await abrirTicket({ asunto, mensaje })
      toast.success(r.message)
      return { ok: true, errores: {} }
    } catch (e) {
      toast.error(mensajeError(e))
      return { ok: false, errores: erroresCampos(e) }
    }
  }, [])
  return {
    contenido: clave ? ayudaDe(clave, tipo) : null,
    puedeAbrirTicket: tipo !== 'jcb' && Boolean(rutaAyuda),
    rutaAyuda,
    enviarTicket: enviar,
  }
}
