import { Link } from 'react-router-dom'
import Logo from '../components/common/Logo'

const ANIO = new Date().getFullYear()

/**
 * Estructura de las pantallas de acceso (sin menú): panel de marca a la izquierda en pantallas grandes y formulario a la derecha.
 * pestana: 'ingresar' | 'registro' muestra las pestañas.
 */
export default function AuthLayout({ children, pestana, ancho = 'max-w-md' }) {
  const clase = (activa) => `flex-1 border-b-2 py-2 text-center text-sm font-medium transition-colors ${activa ? 'border-acento text-texto' : 'border-transparent text-texto-suave hover:text-texto'}`
  return (
    <div className="flex min-h-full">
      <aside className="relative hidden w-[42%] max-w-xl flex-col justify-between overflow-hidden bg-lateral p-10 text-lateral-texto lg:flex">
        {/* Triángulo de la marca como trazo de fondo. */}
        <div className="pointer-events-none absolute -right-24 -top-24 size-80 rotate-12 bg-acento/10 [clip-path:polygon(100%_0,100%_100%,0_100%)]" aria-hidden />
        <div className="pointer-events-none absolute -bottom-40 -left-20 size-96 rounded-full border border-lateral-borde" aria-hidden />
        <Logo sobre="oscuro" className="relative h-16 self-start" />
        <div className="relative">
          <div className="mb-4 h-0.5 w-12 bg-acento" aria-hidden />
          <p className="text-2xl font-semibold leading-snug text-white">Compradores de Venezuela y fabricantes verificados de Gamarra, en una sola plataforma.</p>
          <p className="mt-3 text-sm text-lateral-suave">Cotizaciones, órdenes, seguimiento de producción y envíos con respaldo de JCB.</p>
        </div>
        <p className="relative text-xs text-lateral-suave">© {ANIO} JCB Export &amp; Import Corporation S.A.C.</p>
      </aside>

      <main className="flex flex-1 items-center justify-center p-4 sm:p-8">
        <div className={`w-full ${ancho}`}>
          <div className="mb-6 flex justify-center lg:hidden"><Logo sobre="claro" className="h-14" /></div>
          <div className="rounded-tarjeta border border-borde bg-superficie p-6 shadow-sm sm:p-8">
            {pestana && (
              <nav className="mb-6 flex border-b border-borde" aria-label="Acceso">
                <Link to="/ingresar" className={clase(pestana === 'ingresar')}>Ingresar</Link>
                <Link to="/registro" className={clase(pestana === 'registro')}>Crear cuenta</Link>
              </nav>
            )}
            {children}
          </div>
        </div>
      </main>
    </div>
  )
}
