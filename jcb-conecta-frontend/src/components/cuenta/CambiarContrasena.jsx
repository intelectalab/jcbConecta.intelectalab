import { useState } from 'react'
import { useCambiarContrasena } from '../../hooks/useCuenta'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import MedidorContrasena from '../common/MedidorContrasena'
import Tarjeta from '../common/Tarjeta'

const VACIO = { password_actual: '', password: '', password_confirmation: '' }

export default function CambiarContrasena({ alCambiar }) {
  const [d, setD] = useState(VACIO)
  const [errores, setErrores] = useState({})
  const [guardando, setGuardando] = useState(false)
  const { cambiar } = useCambiarContrasena()

  const guardar = async () => {
    setGuardando(true); setErrores({})
    const r = await cambiar(d)
    setErrores(r.errores)
    if (r.ok) { setD(VACIO); alCambiar?.() }
    setGuardando(false)
  }

  return (
    <Tarjeta titulo="Cambiar contraseña">
      <div className="flex flex-col gap-3">
        <Campo etiqueta="Contraseña actual" type="password" autoComplete="current-password" value={d.password_actual} onChange={(e) => setD({ ...d, password_actual: e.target.value })} error={errores.password_actual} />
        <Campo etiqueta="Nueva contraseña" type="password" autoComplete="new-password" value={d.password} onChange={(e) => setD({ ...d, password: e.target.value })} error={errores.password} ayuda="Usa 10 caracteres o más, con números y símbolos." />
        <MedidorContrasena valor={d.password} />
        <Campo etiqueta="Repite la nueva contraseña" type="password" autoComplete="new-password" value={d.password_confirmation} onChange={(e) => setD({ ...d, password_confirmation: e.target.value })} />
        <div><Boton onClick={guardar} cargando={guardando} disabled={!d.password_actual || !d.password}>Actualizar</Boton></div>
      </div>
    </Tarjeta>
  )
}
