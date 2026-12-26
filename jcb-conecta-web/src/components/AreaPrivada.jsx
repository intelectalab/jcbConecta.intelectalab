import { MenuContext } from '../context/MenuContext'
import { useAuth } from '../context/AuthContext'
import MainLayout from '../layouts/MainLayout'
import { useCargaMenu } from '../hooks/useRutas'
import { Navigate, useLocation } from '../navegacion'
import AnfitrionVida from './vida/AnfitrionVida'
import Cargando from './common/Cargando'
import MensajeError from './common/MensajeError'

/** Exige sesión. Sin sesión, envía al ingreso recordando a dónde iba el usuario. */
export default function AreaPrivada({ children }) {
  const { usuario, cargando } = useAuth()
  const { pathname } = useLocation()
  if (cargando) return <Cargando texto="Verificando sesión…" />
  if (!usuario) return <Navigate to="/ingresar" replace state={{ desde: pathname }} />
  return <ConMenu>{children}</ConMenu>
}

/** Carga el menú del rol: sin él no se muestra ningún módulo. */
function ConMenu({ children }) {
  const { datos: menu, error, recargar } = useCargaMenu()
  if (error) return <div className="p-6"><MensajeError mensaje={error} alReintentar={recargar} /></div>
  if (!menu) return <Cargando texto="Cargando menú…" />
  return (
    <MenuContext.Provider value={menu}>
      <AnfitrionVida><MainLayout>{children}</MainLayout></AnfitrionVida>
    </MenuContext.Provider>
  )
}
