import { Link } from 'react-router-dom'

/** Estructura de las pantallas de acceso (sin menú). pestana: 'ingresar' | 'registro' muestra las pestañas. */
export default function AuthLayout({ children, pestana, ancho = 'max-w-md' }) {
  const clase = (activa) => `flex-1 border-b-2 py-2 text-center text-sm font-medium ${activa ? 'border-primario text-primario' : 'border-transparent text-texto-suave hover:text-texto'}`
  return (
    <div className="flex min-h-full items-center justify-center p-4">
      <div className={`w-full ${ancho} rounded-tarjeta border border-borde bg-superficie p-6 shadow-sm`}>
        <div className="mb-4 text-center text-lg font-semibold">{import.meta.env.VITE_APP_NAME ?? 'JCB CONECTA'}</div>
        {pestana && (
          <nav className="mb-5 flex border-b border-borde" aria-label="Acceso">
            <Link to="/ingresar" className={clase(pestana === 'ingresar')}>Ingresar</Link>
            <Link to="/registro" className={clase(pestana === 'registro')}>Crear cuenta</Link>
          </nav>
        )}
        {children}
      </div>
    </div>
  )
}
