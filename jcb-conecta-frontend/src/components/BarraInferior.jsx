import { NavLink } from 'react-router-dom'
import { useMenu } from '../context/MenuContext'
import { iconoPorNombre } from '../utils/iconos'

/** Pestañas inferiores en celular para comprador y fabricante (1.8): Inicio, Catálogo o Productos, Pedidos, Chat, Cuenta. */
const PESTANAS = [['inicio'], ['catalogo', 'mis_productos'], ['mis_ordenes'], ['chat'], ['cuenta']]
const TITULOS = { mis_ordenes: 'Pedidos', cuenta: 'Cuenta', catalogo: 'Catálogo', mis_productos: 'Productos', chat: 'Chat' }

export default function BarraInferior({ contadores = {} }) {
  const items = useMenu().secciones.flatMap((s) => s.items)
  const tabs = PESTANAS.map((claves) => items.find((i) => claves.includes(i.clave))).filter(Boolean)
  if (!items.some((i) => i.clave === 'inicio') || tabs.length < 3) return null
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 grid border-t border-borde bg-superficie lg:hidden" style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }} aria-label="Accesos rápidos">
      {tabs.map((t) => {
        const Icono = iconoPorNombre(t.icono)
        return (
          <NavLink key={t.clave} to={t.ruta} className={({ isActive }) => `relative flex flex-col items-center gap-0.5 py-2 text-xs ${isActive ? 'text-primario' : 'text-texto-suave'}`}>
            <Icono className="size-5" aria-hidden />
            {TITULOS[t.clave] ?? t.titulo}
            {contadores[t.clave] > 0 && <span className="absolute right-1/4 top-1 size-2 rounded-full bg-peligro" aria-hidden />}
          </NavLink>
        )
      })}
    </nav>
  )
}
