import { KeyRound, LogIn, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { Navigate, useLocation } from '@/navegacion'
import Boton from '../../components/common/Boton'
import Campo from '../../components/common/Campo'
import Modal from '../../components/common/Modal'
import { useAuth } from '../../context/AuthContext'
import useIngreso from '../../hooks/useIngreso'
import AuthLayout from '../../layouts/AuthLayout'

export default function Ingresar() {
  const { usuario } = useAuth()
  const ubicacion = useLocation()
  const ingreso = useIngreso(ubicacion.state?.desde ?? '/')
  const [correo, setCorreo] = useState('')
  const [password, setPassword] = useState('')
  const [codigo, setCodigo] = useState('')
  const [recuperando, setRecuperando] = useState(false)
  const [correoRecuperar, setCorreoRecuperar] = useState('')

  if (usuario) return <Navigate to={ubicacion.state?.desde ?? '/'} replace state={{ trasIngreso: true }} />

  const enviarRecuperacion = async () => {
    const r = await ingreso.pedirRecuperacion(correoRecuperar)
    if (r) { toast.success(r.message); setRecuperando(false) }
  }

  if (ingreso.paso === 'dos-pasos') {
    const d = ingreso.dosPasos
    return (
      <AuthLayout>
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); ingreso.enviarCodigo(codigo) }}>
          <h1 className="titular-marca flex items-center gap-2 text-2xl leading-tight"><ShieldCheck className="size-5" aria-hidden />Verificación en dos pasos</h1>
          <p className="text-sm text-texto-suave">Los usuarios de JCB confirman su identidad con un código de 6 dígitos.</p>
          {d.configurar && (
            <div className="rounded-control border border-borde bg-superficie-alt p-3 text-sm">
              <p className="mb-2">Primera vez: agrega esta cuenta en tu app autenticadora (Google Authenticator, Microsoft Authenticator u otra) con la clave:</p>
              <code className="block break-all rounded bg-superficie p-2 text-xs">{d.secreto}</code>
              <p className="mt-2 text-xs text-texto-suave">Si tu app acepta enlaces de configuración, usa: <span className="break-all">{d.otpauth}</span></p>
            </div>
          )}
          <Campo etiqueta="Código de la app autenticadora" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
            value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} error={ingreso.errores.codigo} autoFocus />
          {ingreso.mensaje && !ingreso.errores.codigo && <p className="text-sm text-peligro" role="alert">{ingreso.mensaje}</p>}
          <div className="flex gap-2">
            <Boton variante="secundario" onClick={ingreso.volver}>Volver</Boton>
            <Boton type="submit" className="flex-1" cargando={ingreso.enviando} disabled={codigo.length !== 6}>Verificar e ingresar</Boton>
          </div>
        </form>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout pestana="ingresar">
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); ingreso.enviarCredenciales(correo, password) }}>
        <div className="mb-2">
          <h1 className="titular-marca text-2xl leading-tight">Ingresa a JCB CONECTA</h1>
          <p className="mt-2 text-sm text-texto-suave">Usa el correo y la contraseña de tu cuenta.</p>
        </div>
        <Campo etiqueta="Correo" type="email" autoComplete="username" required value={correo} onChange={(e) => setCorreo(e.target.value)} error={ingreso.errores.correo} />
        <Campo etiqueta="Contraseña" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} error={ingreso.errores.password} />
        {ingreso.mensaje && !ingreso.errores.correo && <p className="text-sm text-peligro" role="alert">{ingreso.mensaje}</p>}
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={ingreso.mantener} onChange={(e) => ingreso.setMantener(e.target.checked)} />Mantener sesión</label>
          <button type="button" className="text-primario hover:underline" onClick={() => { setCorreoRecuperar(correo); setRecuperando(true) }}>¿Olvidaste tu contraseña?</button>
        </div>
        <Boton type="submit" icono={LogIn} cargando={ingreso.enviando}>Ingresar</Boton>
      </form>

      <Modal abierto={recuperando} titulo="Recuperar contraseña" alCerrar={() => setRecuperando(false)}
        pie={<><Boton variante="secundario" onClick={() => setRecuperando(false)}>Cancelar</Boton><Boton icono={KeyRound} cargando={ingreso.enviando} onClick={enviarRecuperacion}>Enviar enlace</Boton></>}>
        <p className="mb-3 text-sm text-texto-suave">Te enviaremos un enlace para crear una contraseña nueva.</p>
        <Campo etiqueta="Correo" type="email" value={correoRecuperar} onChange={(e) => setCorreoRecuperar(e.target.value)} error={ingreso.errores.correo} />
      </Modal>
    </AuthLayout>
  )
}
