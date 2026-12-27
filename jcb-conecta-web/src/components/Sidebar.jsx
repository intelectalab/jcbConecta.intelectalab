import { useState } from 'react'
import { ChevronDown, LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { NavLink, useLocation } from '@/navegacion'
import { useMenu } from '../context/MenuContext'
import Logo from './common/Logo'
import { viendoComo } from '../utils/almacenSesion'
import { iconoPorNombre } from '../utils/iconos'

// Grupos plegados: se recuerdan en este navegador.
const CLAVE_PLEGADOS = 'jcb_menu_plegados'

const leerPlegados = () => {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE_PLEGADOS))
    return Array.isArray(v) ? v : []
  } catch { return [] }
}

const esActiva = (ruta, actual) => actual === ruta || actual.startsWith(`${ruta}/`)

/** Menú lateral construido con GET /api/menu (según el rol del usuario). Cada grupo se puede plegar. */
export default function Sidebar({ contraido, alContraer, abiertoMovil, alCerrarMovil, alSalir, contadores = {} }) {
  const { secciones } = useMenu()
  const { pathname } = useLocation()
  const [plegados, setPlegados] = useState(leerPlegados)

  const alternar = (seccion) => {
    setPlegados((antes) => {
      const nuevos = antes.includes(seccion) ? antes.filter((s) => s !== seccion) : [...antes, seccion]
      try { localStorage.setItem(CLAVE_PLEGADOS, JSON.stringify(nuevos)) } catch { /* sin espacio: solo dura la sesión */ }
      return nuevos
    })
  }

  return (
    <>
      {abiertoMovil && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={alCerrarMovil} aria-hidden />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-lateral text-lateral-texto transition-all lg:static
          ${contraido ? 'lg:w-16' : 'lg:w-64'} ${abiertoMovil ? 'w-64 translate-x-0' : 'w-64 -translate-x-full lg:translate-x-0'}`}
        aria-label="Menú principal"
      >
        <div className={`flex h-16 items-center border-b border-lateral-borde px-4 ${contraido ? 'lg:justify-center' : 'justify-between'}`}>
          <span className={contraido ? 'lg:hidden' : ''}><Logo sobre="oscuro" className="h-9" /></span>
          <button type="button" onClick={alContraer} className="hidden rounded-control p-1.5 text-lateral-suave hover:bg-lateral-hover hover:text-white lg:inline-flex" aria-label={contraido ? 'Expandir menú' : 'Contraer menú'}>
            {contraido ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
          </button>
        </div>
        <nav className="menu-desplazable flex-1 overflow-y-auto px-2 py-4">
          {secciones.map((s, i) => {
            // Con el menú contraído (solo iconos) no hay títulos de grupo: se ven todos los módulos.
            const plegado = !contraido && plegados.includes(s.seccion)
            // Plegado, el grupo sigue mostrando la pantalla abierta para no perder la ubicación.
            const visibles = plegado ? s.items.filter((item) => esActiva(item.ruta, pathname)) : s.items
            const pendientes = s.items.reduce((suma, item) => suma + (contadores[item.clave] > 0 ? contadores[item.clave] : 0), 0)
            const idGrupo = `menu-grupo-${i}`
            return (
              <div key={s.seccion} className={plegado ? 'mb-2' : 'mb-5'}>
                {!contraido && (
                  <button type="button" onClick={() => alternar(s.seccion)} aria-expanded={!plegado} aria-controls={idGrupo}
                    className="group flex w-full items-center gap-2 rounded-control px-3 py-1 text-left text-xs font-medium text-lateral-suave hover:text-white focus-visible:outline-2 focus-visible:outline-acento">
                    <span className="flex-1 truncate">{s.seccion}</span>
                    {plegado && pendientes > 0 && (
                      <span className="rounded-full bg-peligro px-1.5 font-semibold text-white" aria-label={`${pendientes} pendientes en el grupo`}>{pendientes}</span>
                    )}
                    <ChevronDown className={`size-3.5 shrink-0 transition-transform motion-reduce:transition-none ${plegado ? '-rotate-90' : ''}`} aria-hidden />
                  </button>
                )}
                <div id={idGrupo} className={contraido ? '' : 'mt-0.5'}>
                  {visibles.map((item) => {
                    const Icono = iconoPorNombre(item.icono)
                    return (
                      <NavLink key={item.clave} to={item.ruta} onClick={alCerrarMovil} title={contraido ? item.titulo : undefined}
                        className={({ isActive }) => `relative flex items-center gap-3 rounded-control px-3 py-2 text-sm transition-colors ${isActive ? 'puntada-activa bg-lateral-hover font-medium text-white [&_svg]:text-acento-lateral' : 'hover:bg-lateral-hover hover:text-white'}`}>
                        <span className="relative">
                          <Icono className="size-4 shrink-0" aria-hidden />
                          {contraido && contadores[item.clave] > 0 && <span className="absolute -right-1.5 -top-1.5 size-2 rounded-full bg-peligro" aria-hidden />}
                        </span>
                        {!contraido && <span className="flex-1 truncate">{item.titulo}</span>}
                        {!contraido && contadores[item.clave] > 0 && (
                          <span className="rounded-full bg-peligro px-1.5 text-xs font-semibold text-white" aria-label={`${contadores[item.clave]} pendientes`}>{contadores[item.clave]}</span>
                        )}
                      </NavLink>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </nav>
        <div className="border-t border-lateral-borde p-2">
          <button type="button" onClick={alSalir} className="flex w-full items-center gap-3 rounded-control px-3 py-2 text-sm hover:bg-lateral-hover hover:text-white">
            <LogOut className="size-4" aria-hidden />{!contraido && (viendoComo() ? 'Volver a mi cuenta' : 'Cerrar sesión')}
          </button>
        </div>
      </aside>
    </>
  )
}
