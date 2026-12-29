import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'

const ENFOCABLES = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
// Ventanas abiertas, de abajo hacia arriba: Escape y el tabulador actúan solo sobre la última.
const pila = []

/** Ventana modal. Se cierra con Escape, con el botón o tocando fuera. En el celular ocupa la parte baja de la pantalla. icono: de lucide-react. */
export default function Modal({ abierto, titulo, alCerrar, children, pie, ancho = 'max-w-lg', icono: Icono }) {
  const caja = useRef(null)
  const cerrar = useRef(alCerrar)
  useEffect(() => { cerrar.current = alCerrar })

  useEffect(() => {
    if (!abierto) return undefined
    const yo = {}
    const antes = document.activeElement
    pila.push(yo)
    if (!caja.current?.contains(document.activeElement)) caja.current?.focus({ preventScroll: true })
    const tecla = (e) => {
      if (pila.at(-1) !== yo) return
      if (e.key === 'Escape') { cerrar.current(); return }
      if (e.key !== 'Tab') return
      const lista = [...(caja.current?.querySelectorAll(ENFOCABLES) ?? [])].filter((x) => x.offsetParent)
      if (!lista.length) return
      const fuera = !caja.current.contains(document.activeElement) || document.activeElement === caja.current
      if (e.shiftKey ? fuera || document.activeElement === lista[0] : document.activeElement === lista.at(-1)) { e.preventDefault(); lista.at(e.shiftKey ? -1 : 0).focus() }
    }
    window.addEventListener('keydown', tecla)
    return () => { window.removeEventListener('keydown', tecla); pila.splice(pila.indexOf(yo), 1); antes?.focus?.({ preventScroll: true }) }
  }, [abierto])

  if (!abierto) return null
  return (
    <div className="velo fixed inset-0 z-50 flex items-end justify-center bg-lateral/55 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && alCerrar()}>
      <div ref={caja} tabIndex={-1} role="dialog" aria-modal="true" aria-label={titulo} className={`ventana flex max-h-[92vh] w-full ${ancho} flex-col overflow-hidden rounded-t-2xl bg-superficie shadow-2xl outline-none sm:rounded-xl`}>
        <header className="bg-primario text-primario-texto">
          <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
            {Icono && <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-acento"><Icono className="size-5" aria-hidden /></span>}
            <h2 className="titular-pagina min-w-0 flex-1 text-base sm:text-lg">{titulo}</h2>
            <button type="button" onClick={alCerrar} aria-label="Cerrar" className="rounded-full p-1.5 text-primario-texto/75 transition hover:rotate-90 hover:bg-white/10 hover:text-primario-texto"><X className="size-5" /></button>
          </div>
          <div className="hilo text-acento" aria-hidden />
        </header>
        <div className="overflow-y-auto px-4 py-4 sm:px-5">{children}</div>
        {pie && <footer className="flex flex-wrap justify-end gap-2 border-t border-borde bg-fondo px-4 py-3 sm:px-5">{pie}</footer>}
      </div>
    </div>
  )
}
