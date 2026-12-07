import { Bell } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import useNotificaciones from '../hooks/useNotificaciones'
import { fechaHora } from '../utils/formato'
import Boton from './common/Boton'
import EstadoVacio from './common/EstadoVacio'
import Modal from './common/Modal'

/** Campana de notificaciones con contador de no leídas. */
export default function Campana() {
  const { no_leidas: noLeidas, items, marcarLeidas } = useNotificaciones()
  const [abierta, setAbierta] = useState(false)
  const navegar = useNavigate()

  return (
    <>
      <button type="button" onClick={() => setAbierta(true)} className="relative rounded-control p-2 text-texto-suave hover:bg-superficie-alt" aria-label={`Notificaciones${noLeidas ? `: ${noLeidas} sin leer` : ''}`}>
        <Bell className="size-5" />
        {noLeidas > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-peligro px-1 text-xs text-white">{noLeidas}</span>}
      </button>
      <Modal abierto={abierta} titulo="Notificaciones" alCerrar={() => setAbierta(false)}
        pie={<><Boton variante="secundario" onClick={marcarLeidas} disabled={!noLeidas}>Marcar todas como leídas</Boton><Boton onClick={() => setAbierta(false)}>Cerrar</Boton></>}>
        {items.length === 0 ? <EstadoVacio mensaje="Sin notificaciones" /> : (
          <ul className="divide-y divide-borde">
            {items.map((n) => (
              <li key={n.id}>
                <button type="button" className="flex w-full items-start gap-3 py-2 text-left disabled:cursor-default" disabled={!n.enlace}
                  onClick={() => { setAbierta(false); navegar(n.enlace) }}>
                  <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.leida_at ? 'bg-borde' : 'bg-primario'}`} aria-hidden />
                  <span><span className="block text-sm">{n.texto}</span><span className="text-xs text-texto-suave">{fechaHora(n.created_at)}</span></span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </>
  )
}
