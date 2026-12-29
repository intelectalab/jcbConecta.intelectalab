import { Link } from '@/navegacion'
import Logo from '../components/common/Logo'

const ANIO = new Date().getFullYear()

/** Etapas de una orden (Orden::ETAPAS, hitos 1 a 6): la costura del panel de marca las recorre de Gamarra al comprador. */
const HITOS = ['Anticipo confirmado', 'Producción iniciada', 'Control de calidad', 'Despachado desde Gamarra', 'Recibido en JCB', 'Entregado al comprador']

/**
 * Estructura de las pantallas de acceso (sin menú).
 * En pantallas grandes: panel de marca con la costura de hitos a la izquierda y el formulario a la derecha.
 * En pantallas chicas: franja de marca arriba y el formulario debajo.
 * pestana: 'ingresar' | 'registro' muestra las pestañas.
 */
export default function AuthLayout({ children, pestana, ancho = 'max-w-sm' }) {
  return (
    <div className="flex min-h-full flex-col bg-superficie lg:flex-row">
      <aside className="sticky top-0 hidden h-dvh min-h-[38rem] w-[44%] max-w-2xl shrink-0 flex-col gap-10 overflow-hidden bg-lateral px-12 py-10 text-lateral-texto lg:flex">
        <Logo sobre="oscuro" className="h-14 self-start" />
        <div className="max-w-md">
          <h2 className="titular-marca text-[2rem] leading-[1.15] text-white">De Gamarra a Venezuela, cada orden a la vista.</h2>
          <p className="mt-4 max-w-sm text-[0.9375rem] leading-relaxed text-lateral-suave">
            JCB verifica a los fabricantes, resguarda el anticipo y sigue la producción hasta la entrega:
          </p>
        </div>
        <ol className="costura relative flex flex-1 flex-col justify-between gap-3 pl-8" aria-label="Etapas de una orden">
          {HITOS.map((h, i) => (
            <li key={h} className="costura-hito relative text-[0.9375rem]" style={{ '--i': i }}>
              <span className={`costura-nudo ${i === 0 || i === HITOS.length - 1 ? 'costura-nudo-extremo' : ''}`} aria-hidden />
              {h}
            </li>
          ))}
        </ol>
        <p className="text-xs text-lateral-suave">© {ANIO} JCB Export &amp; Import Corporation S.A.C.</p>
      </aside>

      <header className="relative bg-lateral px-5 pb-6 pt-5 lg:hidden">
        <Logo sobre="oscuro" className="h-11" />
        <p className="titular-marca mt-4 text-lg leading-snug text-white">De Gamarra a Venezuela, cada orden a la vista.</p>
        <div className="costura-franja absolute inset-x-0 bottom-0 h-0.5" aria-hidden />
      </header>

      <main className="flex flex-1 items-start justify-center px-5 py-8 sm:px-10 lg:items-center lg:py-12">
        <div className={`w-full ${ancho}`}>
          {pestana && (
            <nav className="mb-8 flex gap-6 border-b border-borde" aria-label="Acceso">
              <Pestana a="/ingresar" activa={pestana === 'ingresar'}>Ingresar</Pestana>
              <Pestana a="/registro" activa={pestana === 'registro'}>Crear cuenta</Pestana>
            </nav>
          )}
          {children}
          <p className="mt-10 text-center text-xs text-texto-suave">
            <Link className="hover:underline" to="/privacidad">Política de privacidad</Link> · <Link className="hover:underline" to="/eliminar-cuenta">Eliminar cuenta</Link>
          </p>
        </div>
      </main>
    </div>
  )
}

function Pestana({ a, activa, children }) {
  return (
    <Link to={a} aria-current={activa ? 'page' : undefined}
      className={`-mb-px border-b-2 pb-2.5 text-sm font-medium transition-colors ${activa ? 'border-acento text-texto' : 'border-transparent text-texto-suave hover:text-texto'}`}>
      {children}
    </Link>
  )
}
