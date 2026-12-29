import { CircleHelp, Menu as MenuIcono } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useLocation } from '@/navegacion'
import PanelAyuda from '../components/ayuda/PanelAyuda'
import BuscadorGlobal from '../components/BuscadorGlobal'
import AvisoVerComo from '../components/AvisoVerComo'
import Campana from '../components/Campana'
import BarraInferior from '../components/BarraInferior'
import MenuUsuario from '../components/MenuUsuario'
import Sidebar from '../components/Sidebar'
import useContadores from '../hooks/useContadores'
import { useAuth } from '../context/AuthContext'
import { useMenu } from '../context/MenuContext'

/** Estructura de las pantallas internas: menú lateral, barra superior y contenido. */
export default function MainLayout({ children }) {
  const { salir } = useAuth()
  const { secciones } = useMenu()
  const { pathname } = useLocation()
  const [contraido, setContraido] = useState(false)
  const [abiertoMovil, setAbiertoMovil] = useState(false)
  const [ayuda, setAyuda] = useState(false)
  const cerrarAyuda = useCallback(() => setAyuda(false), [])
  const contadores = useContadores()
  const conBarra = secciones.some((s) => s.items.some((i) => i.clave === 'inicio'))

  const seccion = secciones.find((s) => s.items.some((i) => pathname.startsWith(i.ruta)))
  const actual = seccion?.items.find((i) => pathname.startsWith(i.ruta))

  return (
    <div className="flex h-full">
      <Sidebar contraido={contraido} alContraer={() => setContraido((v) => !v)} abiertoMovil={abiertoMovil}
        alCerrarMovil={() => setAbiertoMovil(false)} alSalir={salir} contadores={contadores} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AvisoVerComo />
        <header className="flex h-16 items-center gap-3 border-b border-borde bg-superficie px-4 lg:px-6">
          <button type="button" className="rounded-control p-1.5 lg:hidden" onClick={() => setAbiertoMovil(true)} aria-label="Abrir menú"><MenuIcono className="size-5" /></button>
          <nav className="min-w-0 flex-1 truncate text-sm text-texto-suave" aria-label="Ubicación">
            {seccion && <span className="hidden sm:inline">{seccion.seccion} / </span>}<b className="font-semibold text-texto max-sm:sr-only">{actual?.titulo ?? 'Inicio'}</b>
          </nav>
          <BuscadorGlobal />
          <button type="button" onClick={() => setAyuda(true)} aria-haspopup="dialog" title="Ayuda de esta pantalla"
            className="inline-flex h-9 items-center gap-1.5 rounded-control px-2 text-sm text-texto-suave hover:bg-superficie-alt hover:text-texto">
            <CircleHelp className="size-5" aria-hidden /><span className="hidden md:inline">Ayuda</span><span className="sr-only md:hidden">Ayuda de esta pantalla</span>
          </button>
          <Campana />
          <MenuUsuario />
        </header>
        <main className={`flex-1 overflow-y-auto p-4 lg:p-6 ${conBarra ? 'pb-20 lg:pb-6' : ''}`}>{children}</main>
        <BarraInferior contadores={contadores} />
        <PanelAyuda abierto={ayuda} pantalla={actual} alCerrar={cerrarAyuda} />
      </div>
    </div>
  )
}
