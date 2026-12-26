import { Eye, Undo2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Boton from './common/Boton'

/** V5: franja fija mientras el administrador ve la plataforma como otro usuario. */
export default function AvisoVerComo() {
  const { usuario, salir } = useAuth()
  if (!usuario.ver_como) return null
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-acento px-4 py-2 text-sm text-acento-texto lg:px-6">
      <Eye className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="sm:hidden">Viendo como <b>{usuario.nombre}</b> (solo consulta)</span>
        <span className="hidden sm:inline">Estás viendo la plataforma como <b>{usuario.nombre}</b>{usuario.empresa ? ` (${usuario.empresa.razon_social})` : ''}. Solo de consulta: los cambios están bloqueados.</span>
      </span>
      <Boton tamano="sm" icono={Undo2} onClick={salir}>Volver a mi cuenta</Boton>
    </div>
  )
}
