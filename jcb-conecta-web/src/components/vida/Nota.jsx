import { TriangleAlert } from 'lucide-react'

const TONOS = { aviso: 'bg-aviso-fondo text-aviso', exito: 'bg-exito-fondo text-exito', peligro: 'bg-peligro-fondo text-peligro', info: 'bg-info-fondo text-info', neutro: 'bg-superficie-alt text-texto' }

/** Mensaje dentro de una tarjeta o ventana. */
export default function Nota({ tono = 'aviso', icono: Icono = TriangleAlert, children, className = '' }) {
  return <div className={`flex items-start gap-2 rounded-control p-3 text-sm ${TONOS[tono]} ${className}`}><Icono className="mt-0.5 size-4 shrink-0" aria-hidden /><div className="min-w-0">{children}</div></div>
}
