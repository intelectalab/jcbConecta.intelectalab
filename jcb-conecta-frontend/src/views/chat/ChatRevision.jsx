import BurbujaMensaje from '../../components/chat/BurbujaMensaje'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Tarjeta from '../../components/common/Tarjeta'
import { useRevisionChat } from '../../hooks/useChat'
import { fechaHora } from '../../utils/formato'
import { CHAT_APELACION, CHAT_MENSAJE } from '../../utils/estados'
import Par from '../../components/common/Par'

export default function ChatRevision() {
  const r = useRevisionChat()
  const { hilo, verHilo, revisarMensaje, resolverApelacion } = r
  const pendientes = r.datos?.apelaciones.filter((a) => a.estado === CHAT_APELACION.PENDIENTE).length ?? 0

  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina titulo="Chat · revisión de mensajes"
        descripcion="Mensajes retenidos automáticamente por contener datos de contacto directo. Aprobar publica el mensaje con los datos ocultos."
        acciones={<BotonActualizar alActualizar={r.recargar} cargando={r.cargando} />} />
      {r.error && <MensajeError mensaje={r.error} alReintentar={r.recargar} />}
      {!r.datos ? <Cargando /> : (
        <>
          <Tarjeta titulo="Mensajes retenidos">
            {!r.datos.retenidos.length ? <EstadoVacio mensaje="Sin mensajes retenidos" /> : (
              <ul className="divide-y divide-borde">
                {r.datos.retenidos.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs"><b className="text-sm">{m.emisor}</b><span>{m.empresa}</span><Insignia tono="aviso">{m.motivo}</Insignia><span className="text-texto-suave">{m.referencia} · {fechaHora(m.fecha)}</span></div>
                      <p className="mt-1 text-sm">{m.texto}</p>
                      {m.apelacion && <p className="mt-1 text-xs text-texto-suave">Apelación ({m.apelacion.estado}): «{m.apelacion.motivo}»</p>}
                    </div>
                    {m.estado === CHAT_MENSAJE.PENDIENTE ? (
                      <div className="flex gap-2">
                        <Boton tamano="sm" onClick={() => revisarMensaje(m.id, true)}>Aprobar ocultando</Boton>
                        <Boton variante="secundario" tamano="sm" onClick={() => revisarMensaje(m.id, false)}>Bloquear</Boton>
                      </div>
                    ) : <Insignia>{m.estado}</Insignia>}
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
          <Tarjeta titulo="Apelaciones de usuarios" acciones={<Insignia tono={pendientes ? 'aviso' : 'neutro'}>{pendientes}</Insignia>}>
            {!r.datos.apelaciones.length ? <EstadoVacio mensaje="Sin apelaciones" /> : (
              <ul className="divide-y divide-borde">
                {r.datos.apelaciones.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1 text-sm">
                      <div className="flex items-center gap-2"><Insignia>{a.estado}</Insignia><span className="text-xs text-texto-suave">{a.emisor} · {a.motivo_retencion} · {a.referencia}</span></div>
                      <p className="mt-1">«{a.texto}»</p><p className="text-xs text-texto-suave">Motivo de la apelación: {a.motivo}</p>
                    </div>
                    {a.estado === CHAT_APELACION.PENDIENTE && (
                      <div className="flex gap-2">
                        <Boton tamano="sm" onClick={() => resolverApelacion(a.id, true)}>Aceptar apelación</Boton>
                        <Boton variante="secundario" tamano="sm" onClick={() => resolverApelacion(a.id, false)}>Rechazar</Boton>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
          <Tarjeta titulo="Conversaciones activas (supervisión)">
            {!r.datos.conversaciones.length ? <EstadoVacio mensaje="Sin conversaciones" /> : (
              <ul className="divide-y divide-borde">
                {r.datos.conversaciones.map((h) => (
                  <li key={h.id}>
                    <button type="button" className="w-full py-2 text-left hover:bg-superficie-alt" onClick={() => verHilo(h.id)}>
                      <div className="text-sm font-medium"><Par desde={h.comprador} hasta={h.fabricante} /></div>
                      <div className="text-xs text-texto-suave">{h.referencia} · {h.mensajes} mensajes</div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
        </>
      )}
      <Modal abierto={Boolean(hilo)} titulo={hilo ? `${hilo.comprador} con ${hilo.fabricante} · ${hilo.referencia}` : ''} alCerrar={r.cerrarHilo} ancho="max-w-2xl">
        <p className="mb-3 text-xs text-texto-suave">Vista de supervisión (solo lectura).</p>
        <div className="flex flex-col gap-3">{hilo?.mensajes.map((m) => <BurbujaMensaje key={m.id} m={m} supervision />)}</div>
        {hilo && !hilo.mensajes.length && <EstadoVacio mensaje="Sin mensajes" />}
      </Modal>
    </div>
  )
}
