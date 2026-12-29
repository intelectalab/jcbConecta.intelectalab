import { AlertTriangle } from 'lucide-react'
import { fechaHora } from '../../utils/formato'
import Boton from '../common/Boton'
import { CHAT_MENSAJE } from '../../utils/estados'

/** Un mensaje del chat. Si es propio y fue retenido o bloqueado, lo explica y permite apelar. */
export default function BurbujaMensaje({ m, alApelar, supervision = false }) {
  const derecha = supervision ? m.emisor === 'comprador' : m.propio
  const retenido = m.estado === CHAT_MENSAJE.PENDIENTE || m.estado === CHAT_MENSAJE.BLOQUEADO
  return (
    <div className={`flex flex-col ${derecha ? 'items-end' : 'items-start'}`}>
      <div className={`max-w-[80%] rounded-tarjeta px-3 py-2 text-sm ${retenido ? 'border border-dashed border-aviso bg-aviso-fondo' : derecha ? 'bg-primario text-primario-texto' : 'bg-superficie-alt'}`}>
        {m.texto}
        {supervision && m.texto_publicado && m.texto_publicado !== m.texto && <div className="mt-1 text-xs opacity-80">Publicado como: {m.texto_publicado}</div>}
      </div>
      <div className="mt-0.5 text-xs text-texto-suave">{m.emisor === 'comprador' ? 'Comprador' : 'Fabricante'} · {fechaHora(m.fecha)}{m.estado === CHAT_MENSAJE.APROBADO ? ' · publicado con datos ocultos' : ''}</div>
      {retenido && (m.propio || supervision) && (
        <div className="mt-1 flex max-w-[80%] items-start gap-1.5 text-xs text-aviso" role="status">
          <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden />
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span>{m.estado === CHAT_MENSAJE.PENDIENTE ? `Mensaje retenido por JCB: «${m.motivo}». Está en revisión y no fue enviado.` : `Mensaje bloqueado por JCB: «${m.motivo}».`}</span>
            {m.apelacion ? <span>Apelación: {m.apelacion}</span> : alApelar && <Boton variante="fantasma" tamano="sm" onClick={() => alApelar(m)}>Apelar</Boton>}
          </div>
        </div>
      )}
    </div>
  )
}
