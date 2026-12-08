import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Boton from '../../components/common/Boton'
import Campo from '../../components/common/Campo'
import MedidorContrasena from '../../components/common/MedidorContrasena'
import AuthLayout from '../../layouts/AuthLayout'
import { useRestablecer } from '../../hooks/useIngreso'

/** Crear contraseña con el enlace del correo (usuario nuevo o recuperación). */
export default function Restablecer() {
  const [params] = useSearchParams()
  const [password, setPassword] = useState('')
  const [confirmacion, setConfirmacion] = useState('')
  const token = params.get('token')
  const correo = params.get('correo')
  const { enviar: restablecer, enviando, errores, mensaje } = useRestablecer(token, correo)

  const enviar = async (e) => {
    e.preventDefault()
    await restablecer(password, confirmacion)
  }

  return (
    <AuthLayout>
      {!token || !correo ? (
        <p className="text-sm">El enlace no es válido. <Link className="text-primario hover:underline" to="/ingresar">Volver a ingresar</Link></p>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={enviar}>
          <h1 className="titular-marca text-2xl leading-tight">Crear contraseña</h1>
          <p className="text-sm text-texto-suave">Cuenta: {correo}</p>
          <Campo etiqueta="Nueva contraseña" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)}
            error={errores.password} ayuda="Usa 10 caracteres o más, con números y símbolos." />
          <MedidorContrasena valor={password} />
          <Campo etiqueta="Repite la contraseña" type="password" autoComplete="new-password" value={confirmacion} onChange={(e) => setConfirmacion(e.target.value)} />
          {mensaje && !errores.password && <p className="text-sm text-peligro" role="alert">{mensaje}</p>}
          <Boton type="submit" cargando={enviando}>Guardar contraseña</Boton>
        </form>
      )}
    </AuthLayout>
  )
}
