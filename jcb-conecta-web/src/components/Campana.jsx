import { Bell, CheckCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from '@/navegacion'
import useNotificaciones from '../hooks/useNotificaciones'
import { fechaHora } from '../utils/formato'
import EstadoVacio from './common/EstadoVacio'

/** Campana: panel con lo último. Suena cuando llega algo nuevo y cada aviso lleva a su pantalla. */
export default function Campana() {
  const { no_leidas: noLeidas, items, marcarLeidas } = useNotificaciones()
  const [abierta, setAbierta] = useState(false)
  const caja = useRef(null)
  const navegar = useNavigate()

  useEffect(() => {
    if (!abierta) return undefined
    const fuera = (e) => { if (!caja.current?.contains(e.target)) setAbierta(false) }
    const tecla = (e) => { if (e.key === 'Escape') setAbierta(false) }
    document.addEventListener('mousedown', fuera)
    document.addEventListener('keydown', tecla)
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla) }
  }, [abierta])

  return (
    <div ref={caja} className="sm:relative">
      <button type="button" onClick={() => setAbierta((v) => !v)} aria-expanded={abierta} className="relative rounded-full p-2 text-texto-suave transition hover:bg-superficie-alt hover:text-texto" aria-label={`Notificaciones${noLeidas ? `: ${noLeidas} sin leer` : ''}`}>
        <Bell key={noLeidas} className={`size-5 ${noLeidas ? 'suena' : ''}`} />
        {noLeidas > 0 && <span key={`n${noLeidas}`} className="late absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-peligro px-1 text-xs font-semibold text-white">{noLeidas}</span>}
      </button>
      {abierta && (
        <section aria-label="Notificaciones" className="ventana absolute inset-x-2 top-16 z-40 overflow-hidden rounded-xl border border-borde bg-superficie shadow-2xl sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <header className="flex items-center justify-between gap-2 border-b border-borde px-4 py-3">
            <b>Novedades</b>
            {noLeidas > 0 && <button type="button" onClick={marcarLeidas} className="inline-flex items-center gap-1 text-xs font-medium text-acento-fuerte hover:underline"><CheckCheck className="size-4" aria-hidden />Marcar todas como leídas</button>}
          </header>
          {!items.length ? <EstadoVacio mensaje="Estás al día." detalle="Aquí verás lo que hagan las otras partes." /> : (
            <ul className="max-h-[60vh] overflow-y-auto">
              {items.map((n, i) => (
                <li key={n.id} className="entra" style={{ '--i': i }}>
                  <button type="button" disabled={!n.enlace} onClick={() => { setAbierta(false); navegar(n.enlace) }}
                    className={`flex w-full items-start gap-3 border-b border-borde px-4 py-3 text-left transition enabled:hover:bg-superficie-alt disabled:cursor-default ${n.leida_at ? '' : 'bg-acento/8'}`}>
                    <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.leida_at ? 'bg-borde' : 'bg-acento'}`} aria-hidden />
                    <span className="min-w-0"><span className={`block text-sm ${n.leida_at ? '' : 'font-medium'}`}>{n.texto}</span><span className="text-xs text-texto-suave">{fechaHora(n.created_at)}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
