import { useState } from 'react'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { recuperar, restablecer } from '../services/auth'
import { erroresCampos, mensajeError } from '../utils/errores'

/** Lógica del ingreso en dos pasos y de la recuperación de contraseña. */
export default function useIngreso(destino = '/') {
  const { ingresar, verificarDosPasos } = useAuth()
  const navegar = useNavigate()
  const [paso, setPaso] = useState('credenciales')
  const [dosPasos, setDosPasos] = useState(null)
  const [mantener, setMantener] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState(null)

  const ejecutar = async (accion) => {
    setEnviando(true); setErrores({}); setMensaje(null)
    try { return await accion() } catch (e) {
      setErrores(erroresCampos(e)); setMensaje(mensajeError(e)); return null
    } finally { setEnviando(false) }
  }

  const enviarCredenciales = (correo, password) => ejecutar(async () => {
    const r = await ingresar(correo, password, mantener)
    if (r.paso === 'dos-pasos') { setDosPasos(r); setPaso('dos-pasos') } else navegar(destino, { replace: true, state: { trasIngreso: true } })
  })

  const enviarCodigo = (codigo) => ejecutar(async () => {
    await verificarDosPasos(dosPasos.token_temporal, codigo, mantener)
    navegar(destino, { replace: true, state: { trasIngreso: true } })
  })

  const volver = () => { setPaso('credenciales'); setDosPasos(null); setErrores({}); setMensaje(null) }

  const pedirRecuperacion = (correo) => ejecutar(() => recuperar(correo))

  return { paso, dosPasos, mantener, setMantener, enviando, errores, mensaje, enviarCredenciales, enviarCodigo, volver, pedirRecuperacion }
}

/** Crear contraseña con el enlace del correo: guarda, cierra otra sesión abierta y lleva a ingresar. */
export function useRestablecer(token, correo) {
  const { usuario, salir } = useAuth()
  const navegar = useNavigate()
  const [enviando, setEnviando] = useState(false)
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState(null)

  const enviar = async (password, confirmacion) => {
    setEnviando(true); setErrores({}); setMensaje(null)
    try {
      const r = await restablecer({ token, correo, password, password_confirmation: confirmacion })
      // E1: si en este navegador había otra sesión abierta, se cierra para ingresar con la cuenta nueva.
      if (usuario) await salir()
      toast.success(r.message)
      navegar('/ingresar', { replace: true })
    } catch (err) {
      setErrores(erroresCampos(err)); setMensaje(mensajeError(err))
    } finally { setEnviando(false) }
  }

  return { enviar, enviando, errores, mensaje }
}
