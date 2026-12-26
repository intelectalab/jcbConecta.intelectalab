import { useMenu } from '../context/MenuContext'
import { Navigate, useLocation } from '../navegacion'
import NoEncontrado from '../views/NoEncontrado'

/** Muestra la pantalla solo si el rol tiene el módulo en su menú (la API valida el permiso en cada solicitud). */
export default function Modulo({ clave, children }) {
  const { secciones } = useMenu()
  return secciones.some((s) => s.items.some((i) => i.clave === clave)) ? children : <SinPantalla />
}

/** E20: tras ingresar, si la ruta guardada era de otro usuario (o rol), va al inicio del nuevo menú. */
export function SinPantalla() {
  const { inicio } = useMenu()
  const { state } = useLocation()
  return state?.trasIngreso && inicio ? <Navigate to={inicio} replace /> : <NoEncontrado />
}

export function Inicio() {
  const { inicio } = useMenu()
  return inicio ? <Navigate to={inicio} replace /> : <NoEncontrado />
}
