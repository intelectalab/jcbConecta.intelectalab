import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'

/* Ventanas abiertas, de abajo hacia arriba: Escape cierra solo la última. */
const abiertas = []

/** Ventana modal. Se cierra con Escape o con el botón Cerrar. */
export default function Modal({ abierto, titulo, alCerrar, children, pie, ancho = 'max-w-lg' }) {
  const cerrar = useRef(alCerrar)
  useEffect(() => { cerrar.current = alCerrar }, [alCerrar])
  useEffect(() => {
    if (!abierto) return undefined
    const yo = {}
    abiertas.push(yo)
    const tecla = (e) => e.key === 'Escape' && abiertas.at(-1) === yo && cerrar.current()
    window.addEventListener('keydown', tecla)
    return () => { window.removeEventListener('keydown', tecla); abiertas.splice(abiertas.indexOf(yo), 1) }
  }, [abierto])

  if (!abierto) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && alCerrar()}>
      <div role="dialog" aria-modal="true" aria-label={titulo} className={`flex max-h-[90vh] w-full ${ancho} flex-col rounded-tarjeta bg-superficie shadow-xl`}>
        {/* E50: cabecera en el color principal, para que la ventana no se vea toda blanca. */}
        <header className="flex items-center justify-between gap-3 rounded-t-tarjeta bg-primario px-4 py-3 text-primario-texto">
          <h2 className="text-base font-semibold">{titulo}</h2>
          <button type="button" onClick={alCerrar} aria-label="Cerrar" className="rounded-control p-1 text-primario-texto/75 hover:bg-white/10 hover:text-primario-texto"><X className="size-5" /></button>
        </header>
        <div className="overflow-y-auto px-4 py-4">{children}</div>
        {pie && <footer className="flex justify-end gap-2 border-t border-borde px-4 py-3">{pie}</footer>}
      </div>
    </div>
  )
}
