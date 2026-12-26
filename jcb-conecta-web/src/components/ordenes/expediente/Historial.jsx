import { Ban, FileSignature, Flag, Image, MessageSquareWarning, ShieldCheck, Star } from 'lucide-react'
import { fechaHora } from '../../../utils/formato'
import Tarjeta from '../../common/Tarjeta'
import Auditoria from './Auditoria'

const ICONO = { orden: ShieldCheck, terminos: FileSignature, hito: Flag, evidencia: Image, caso: MessageSquareWarning, cancelada: Ban, calificacion: Star }

/** Pestaña Historial (V4, D-28): lo que pasó con la orden y quién lo hizo. JCB ve además la bitácora con cada usuario. */
export default function Historial({ o }) {
  return (
    <div className="flex flex-col gap-4">
      <Tarjeta titulo="Historial de la orden" acciones={<span className="text-xs text-texto-suave">{o.historial.length} {o.historial.length === 1 ? 'evento' : 'eventos'}</span>}>
        <ol className="relative ml-3 border-l-2 border-borde">
          {o.historial.map((e, i) => {
            const Icono = ICONO[e.tipo] ?? Flag
            return (
              <li key={i} className="relative pb-4 pl-6 last:pb-0">
                <span className={`absolute -left-[13px] top-0 flex size-6 items-center justify-center rounded-full ${e.tipo === 'cancelada' ? 'bg-peligro-fondo text-peligro' : 'bg-primario text-primario-texto'}`}><Icono className="size-3.5" aria-hidden /></span>
                <div className="text-sm font-medium">{e.texto}</div>
                <div className="text-xs text-texto-suave">{fechaHora(e.fecha)} · {e.quien}</div>
              </li>
            )
          })}
        </ol>
        <p className="mt-4 rounded-control bg-superficie-alt p-2 text-xs text-texto-suave">
          Una orden no se borra: si ya no corresponde, se solicita su cancelación en «Resumen» y todo queda en este historial.
        </p>
      </Tarjeta>
      {o.auditoria && <Auditoria eventos={o.auditoria} />}
    </div>
  )
}
