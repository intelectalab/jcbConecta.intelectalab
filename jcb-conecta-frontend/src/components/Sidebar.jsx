import { LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useMenu } from '../context/MenuContext'
import { iconoPorNombre } from '../utils/iconos'

/** Menú lateral construido con GET /api/menu (según el rol del usuario). */
export default function Sidebar({ contraido, alContraer, abiertoMovil, alCerrarMovil, alSalir, contadores = {} }) {
  const { secciones } = useMenu()
  const nombreApp = import.meta.env.VITE_APP_NAME ?? 'JCB CONECTA'

  return (
    <>
      {abiertoMovil && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={alCerrarMovil} aria-hidden />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-borde bg-superficie transition-all lg:static
          ${contraido ? 'lg:w-16' : 'lg:w-64'} ${abiertoMovil ? 'w-64 translate-x-0' : 'w-64 -translate-x-full lg:translate-x-0'}`}
        aria-label="Menú principal"
      >
        <div className="flex h-14 items-center justify-between border-b border-borde px-3">
          {!contraido && <span className="font-semibold">{nombreApp}</span>}
          <button type="button" onClick={alContraer} className="hidden rounded-control p-1.5 text-texto-suave hover:bg-superficie-alt lg:inline-flex" aria-label={contraido ? 'Expandir menú' : 'Contraer menú'}>
            {contraido ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-2 py-3">
          {secciones.map((s) => (
            <div key={s.seccion} className="mb-4">
              {!contraido && <div className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-texto-suave">{s.seccion}</div>}
              {s.items.map((item) => {
                const Icono = iconoPorNombre(item.icono)
                return (
                  <NavLink key={item.clave} to={item.ruta} onClick={alCerrarMovil} title={contraido ? item.titulo : undefined}
                    className={({ isActive }) => `flex items-center gap-3 rounded-control px-2 py-2 text-sm ${isActive ? 'bg-primario text-primario-texto' : 'text-texto hover:bg-superficie-alt'}`}>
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
          ))}
        </nav>
        <div className="border-t border-borde p-2">
          <button type="button" onClick={alSalir} className="flex w-full items-center gap-3 rounded-control px-2 py-2 text-sm text-texto hover:bg-superficie-alt">
            <LogOut className="size-4" aria-hidden />{!contraido && 'Cerrar sesión'}
          </button>
        </div>
      </aside>
    </>
  )
}
