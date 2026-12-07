import { Loader2 } from 'lucide-react'

const VARIANTES = {
  primario: 'bg-primario text-primario-texto hover:bg-primario-hover border-transparent',
  secundario: 'bg-superficie text-texto border-borde hover:bg-superficie-alt',
  peligro: 'bg-peligro text-white border-transparent hover:opacity-90',
  fantasma: 'bg-transparent text-texto border-transparent hover:bg-superficie-alt',
}
const TAMANOS = { sm: 'h-8 px-3 text-sm', md: 'h-10 px-4 text-sm' }

/**
 * Botón base. icono: componente de lucide-react.
 * Mientras "cargando" el botón queda deshabilitado aunque la pantalla pase disabled={false} (E9: evita el doble envío).
 */
export default function Boton({ variante = 'primario', tamano = 'md', icono: Icono, cargando = false, disabled = false, className = '', children, ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control border font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTES[variante]} ${TAMANOS[tamano]} ${className}`}
      {...props}
      disabled={cargando || disabled}
      aria-busy={cargando || undefined}
    >
      {cargando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : Icono && <Icono className="size-4" aria-hidden />}
      {children}
    </button>
  )
}
