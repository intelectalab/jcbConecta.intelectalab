import { Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { MenuContext } from '../context/MenuContext'
import MainLayout from '../layouts/MainLayout'
import { useCargaMenu } from '../hooks/useRutas'
import AnfitrionVida from './vida/AnfitrionVida'
import NoEncontrado from '../views/NoEncontrado'
import { PANTALLAS } from '../views/registro'
import Cargando from './common/Cargando'
import MensajeError from './common/MensajeError'

/** Carga el menú del rol y arma las rutas a partir de él. */
export default function AreaPrivada() {
  const { datos: menu, error, recargar: cargar } = useCargaMenu()
  const ubicacion = useLocation()

  if (error) return <div className="p-6"><MensajeError mensaje={error} alReintentar={cargar} /></div>
  if (!menu) return <Cargando texto="Cargando menú…" />

  const items = menu.secciones.flatMap((s) => s.items).filter((i) => PANTALLAS[i.clave])

  return (
    <MenuContext.Provider value={menu}>
      <AnfitrionVida>
      <Routes>
        <Route element={<MainLayout />}>
          <Route index element={menu.inicio ? <Navigate to={menu.inicio} replace /> : <NoEncontrado />} />
          {items.map((i) => {
            const Pantalla = PANTALLAS[i.clave]
            return <Route key={i.clave} path={`${i.ruta}/*`} element={<Suspense fallback={<Cargando />}><Pantalla /></Suspense>} />
          })}
          {/* E20: tras ingresar, si la ruta guardada era de otro usuario (o rol), va al inicio del nuevo menú. */}
          <Route path="*" element={ubicacion.state?.trasIngreso && menu.inicio ? <Navigate to={menu.inicio} replace /> : <NoEncontrado />} />
        </Route>
      </Routes>
      </AnfitrionVida>
    </MenuContext.Provider>
  )
}
