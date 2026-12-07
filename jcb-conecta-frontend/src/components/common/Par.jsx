import { ArrowLeftRight, ArrowRight } from 'lucide-react'

/**
 * Dos nombres unidos por un icono (regla 1, E34): "entre" (comprador y fabricante) o "hacia" (plan actual a plan nuevo).
 * El texto oculto deja la frase completa para lectores de pantalla.
 */
export default function Par({ desde, hasta, tipo = 'entre' }) {
  const Icono = tipo === 'hacia' ? ArrowRight : ArrowLeftRight
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {desde}<Icono className="size-3.5 shrink-0 text-texto-suave" aria-hidden /><span className="sr-only">{tipo === 'hacia' ? ' a ' : ' con '}</span>{hasta}
    </span>
  )
}
