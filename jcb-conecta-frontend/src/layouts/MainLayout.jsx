import { Menu as MenuIcono } from 'lucide-react'
import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import BuscadorGlobal from '../components/BuscadorGlobal'
import Campana from '../components/Campana'
import BarraInferior from '../components/BarraInferior'
import Sidebar from '../components/Sidebar'
import useContadores from '../hooks/useContadores'
import { useAuth } from '../context/AuthContext'
import { useMenu } from '../context/MenuContext'

/** Estructura de las pantallas internas: menú lateral, barra superior y contenido. */
export default function MainLayout() {
  const { usuario, salir } = useAuth()
  const { secciones } = useMenu()
  const { pathname } = useLocation()
  const [contraido, setContraido] = useState(false)
  const [abiertoMovil, setAbiertoMovil] = useState(false)
  const contadores = useContadores()
  const conBarra = secciones.some((s) => s.items.some((i) => i.clave === 'inicio'))

  const seccion = secciones.find((s) => s.items.some((i) => pathname.startsWith(i.ruta)))
  const actual = seccion?.items.find((i) => pathname.startsWith(i.ruta))
  const iniciales = usuario.nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()

  return (
    <div className="flex h-full">
      <Sidebar contraido={contraido} alContraer={() => setContraido((v) => !v)} abiertoMovil={abiertoMovil}
        alCerrarMovil={() => setAbiertoMovil(false)} alSalir={salir} contadores={contadores} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center gap-3 border-b border-borde bg-superficie px-4 lg:px-6">
          <button type="button" className="rounded-control p-1.5 lg:hidden" onClick={() => setAbiertoMovil(true)} aria-label="Abrir menú"><MenuIcono className="size-5" /></button>
          <nav className="min-w-0 flex-1 truncate text-sm text-texto-suave" aria-label="Ubicación">
            {seccion && <span className="hidden sm:inline">{seccion.seccion} / </span>}<b className="font-semibold text-texto">{actual?.titulo ?? 'Inicio'}</b>
          </nav>
          <BuscadorGlobal />
          <Campana />
          <div className="flex items-center gap-2.5 border-l border-borde pl-3">
            <div className="hidden text-right sm:block">
              <div className="text-sm font-medium leading-tight">{usuario.nombre}</div>
              <div className="text-xs text-texto-suave">{usuario.rol?.nombre}</div>
            </div>
            <span className="grid size-9 place-items-center rounded-full bg-lateral text-xs font-semibold text-acento" aria-hidden>{iniciales}</span>
          </div>
        </header>
        <main className={`flex-1 overflow-y-auto p-4 lg:p-6 ${conBarra ? 'pb-20 lg:pb-6' : ''}`}><Outlet /></main>
        <BarraInferior contadores={contadores} />
      </div>
    </div>
  )
}
