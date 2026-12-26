import { useMarca } from '../../context/MarcaContext'

/**
 * Logo de la marca. sobre: 'oscuro' (menú lateral, panel de marca) o 'claro' (tarjetas, fondo de la página).
 * Mientras se procesa ocupa su lugar con el nombre de la aplicación, para no mover la pantalla.
 */
export default function Logo({ sobre = 'claro', className = 'h-10' }) {
  const { logo } = useMarca()
  const nombre = process.env.NEXT_PUBLIC_APP_NAME ?? 'JCB CONECTA'
  if (!logo) return <span className={`inline-flex items-center font-semibold ${className}`}>{nombre}</span>
  return <img src={sobre === 'oscuro' ? logo.claro : logo.oscuro} alt={nombre} className={`w-auto object-contain ${className}`} />
}
