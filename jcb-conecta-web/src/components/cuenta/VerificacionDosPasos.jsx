import { useState } from 'react'
import toast from 'react-hot-toast'
import { useAuth } from '../../context/AuthContext'
import { useDosPasos } from '../../hooks/useCuenta'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Interruptor from '../common/Interruptor'
import Modal from '../common/Modal'
import Tarjeta from '../common/Tarjeta'

export default function VerificacionDosPasos() {
  const { usuario } = useAuth()
  const dosPasos = useDosPasos()
  const [config, setConfig] = useState(null)
  const [codigo, setCodigo] = useState('')
  const [desactivando, setDesactivando] = useState(false)
  const [activando, setActivando] = useState(false)
  const [password, setPassword] = useState('')
  const [errores, setErrores] = useState({})
  const [ocupado, setOcupado] = useState(false)

  const accion = async (fn) => {
    setOcupado(true); setErrores({})
    const r = await fn()
    setErrores(r.errores)
    setOcupado(false)
    return r
  }

  const alternar = (activar) => {
    if (usuario.dos_pasos_obligatorio) return toast('La verificación en dos pasos es obligatoria para el personal de JCB.')
    setErrores({})
    if (activar) return setActivando(true)
    return setDesactivando(true)
  }

  return (
    <Tarjeta titulo="Verificación en dos pasos">
      <div className="flex items-center justify-between gap-4">
        <div><div className="text-sm font-medium">App autenticadora</div>
          <div className="text-xs text-texto-suave">{usuario.dos_pasos_obligatorio ? 'Obligatoria para el personal de JCB' : 'Recomendada'}</div></div>
        <Interruptor activo={usuario.dos_pasos_activo} etiqueta="Verificación en dos pasos" alCambiar={alternar} deshabilitado={ocupado} />
      </div>

      <Modal abierto={activando} titulo="Activar verificación en dos pasos" alCerrar={() => { setActivando(false); setPassword('') }}
        pie={<Boton cargando={ocupado} disabled={!password} onClick={() => accion(() => dosPasos.iniciar(password)).then((r) => { if (r.ok) { setActivando(false); setPassword(''); setConfig(r.respuesta) } })}>Continuar</Boton>}>
        <Campo etiqueta="Confirma con tu contraseña" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errores.password_actual} />
      </Modal>

      <Modal abierto={Boolean(config)} titulo="Activar verificación en dos pasos" alCerrar={() => { setConfig(null); setCodigo('') }}
        pie={<Boton cargando={ocupado} disabled={codigo.length !== 6} onClick={() => accion(() => dosPasos.confirmar(codigo, () => { setConfig(null); setCodigo('') }))}>Activar</Boton>}>
        <p className="mb-2 text-sm">Agrega esta clave en tu app autenticadora y escribe el código que muestra:</p>
        <code className="mb-3 block break-all rounded bg-superficie-alt p-2 text-xs">{config?.secreto}</code>
        <Campo etiqueta="Código de 6 dígitos" inputMode="numeric" maxLength={6} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} error={errores.codigo} />
      </Modal>

      <Modal abierto={desactivando} titulo="Desactivar verificación en dos pasos" alCerrar={() => { setDesactivando(false); setPassword('') }}
        pie={<Boton variante="peligro" cargando={ocupado} disabled={!password} onClick={() => accion(() => dosPasos.desactivar(password, () => { setDesactivando(false); setPassword('') }))}>Desactivar</Boton>}>
        <Campo etiqueta="Confirma con tu contraseña" type="password" value={password} onChange={(e) => setPassword(e.target.value)} error={errores.password} />
      </Modal>
    </Tarjeta>
  )
}
