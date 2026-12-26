import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { usePerfilUsuario } from '../../hooks/useCuenta'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Tarjeta from '../common/Tarjeta'

export default function PerfilUsuario() {
  const { usuario } = useAuth()
  const perfil = usePerfilUsuario()
  const [nombre, setNombre] = useState(usuario.nombre)
  const [errores, setErrores] = useState({})
  const [guardando, setGuardando] = useState(false)

  const guardar = async () => {
    setGuardando(true); setErrores({})
    setErrores((await perfil.guardar(nombre)).errores)
    setGuardando(false)
  }

  return (
    <Tarjeta titulo="Datos del usuario">
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} error={errores.nombre} />
        <Campo etiqueta="Correo" value={usuario.correo} disabled ayuda="Para cambiar el correo, comunícate con JCB." />
        <Campo etiqueta="Rol" value={usuario.rol?.nombre ?? ''} disabled />
      </div>
      <div className="mt-4"><Boton onClick={guardar} cargando={guardando} disabled={nombre.trim() === usuario.nombre}>Guardar cambios</Boton></div>
    </Tarjeta>
  )
}
