import { CheckCircle2, ChevronDown, Circle, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Campo from '../../components/common/Campo'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Pestanas from '../../components/common/Pestanas'
import Tarjeta from '../../components/common/Tarjeta'
import { useAyuda } from '../../hooks/useSoporte'
import { fechaHora } from '../../utils/formato'
import { TICKET } from '../../utils/estados'

/** Ayuda y soporte (empresas) y Soporte (tickets) para JCB: preguntas frecuentes, primeros pasos y tickets. */
export default function Ayuda() {
  const { lista, alternarPaso, abrirTicket, responderTicket, cerrarTicket } = useAyuda()
  const d = lista.datos
  const [pestana, setPestana] = useState(null)
  const [abierta, setAbierta] = useState(-1)
  const [nuevo, setNuevo] = useState(false)
  if (lista.error) return <MensajeError mensaje={lista.error} alReintentar={lista.recargar} />
  if (!d) return <Cargando />
  const activa = pestana ?? (d.soporte ? 'tickets' : 'faq')
  const hechos = d.primeros_pasos.filter((p) => p.completado).length

  return (
    <div>
      <EncabezadoPagina titulo={d.soporte ? 'Soporte (tickets)' : 'Ayuda y soporte'} descripcion="Preguntas frecuentes, guía de inicio y contacto con el equipo de JCB."
        acciones={<><BotonActualizar alActualizar={lista.recargar} cargando={lista.cargando} />{!d.soporte && <Boton icono={Plus} onClick={() => setNuevo(true)}>Nuevo ticket</Boton>}</>} />
      <Pestanas activa={activa} alCambiar={setPestana} opciones={[{ clave: 'faq', etiqueta: 'Preguntas frecuentes' }, { clave: 'pasos', etiqueta: 'Primeros pasos' },
        { clave: 'tickets', etiqueta: d.soporte ? 'Tickets de soporte' : 'Mis tickets' }]} />
      {activa === 'faq' && (
        <Tarjeta>
          <ul className="flex flex-col divide-y divide-borde">
            {d.faq.map((f, i) => (
              <li key={f.pregunta}>
                <button type="button" aria-expanded={abierta === i} onClick={() => setAbierta(abierta === i ? -1 : i)} className="flex w-full items-center justify-between gap-3 py-3 text-left text-sm font-medium">
                  {f.pregunta}<ChevronDown className={`size-4 shrink-0 transition ${abierta === i ? 'rotate-180' : ''}`} aria-hidden />
                </button>
                {abierta === i && <p className="pb-3 text-sm text-texto-suave">{f.respuesta}</p>}
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}
      {activa === 'pasos' && (
        <Tarjeta titulo="Primeros pasos" acciones={<span className="text-xs text-texto-suave">{hechos}/{d.primeros_pasos.length}</span>}>
          <div className="mb-3 h-1.5 rounded-full bg-superficie-alt"><div className="h-full rounded-full bg-exito" style={{ width: `${(hechos / d.primeros_pasos.length) * 100}%` }} /></div>
          <ul className="flex flex-col gap-1">
            {d.primeros_pasos.map((p) => (
              <li key={p.paso}>
                <button type="button" role="checkbox" aria-checked={p.completado} onClick={() => alternarPaso(p.paso)} className="flex w-full items-center gap-3 rounded-control px-2 py-2 text-left text-sm hover:bg-superficie-alt">
                  {p.completado ? <CheckCircle2 className="size-5 text-exito" aria-hidden /> : <Circle className="size-5 text-texto-suave" aria-hidden />}
                  <span className={p.completado ? 'text-texto-suave line-through' : ''}>{p.texto}</span>
                </button>
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}
      {activa === 'tickets' && (!d.tickets.length ? <EstadoVacio mensaje="Sin tickets." /> : (
        <div className="flex flex-col gap-3">
          {d.tickets.map((t) => <TicketTarjeta key={t.id} t={t} soporte={d.soporte} alResponder={responderTicket} alCerrarTicket={cerrarTicket} />)}
        </div>
      ))}
      <ModalTicket abierto={nuevo} alCerrar={() => setNuevo(false)} alEnviar={abrirTicket} />
    </div>
  )
}

function TicketTarjeta({ t, soporte, alResponder, alCerrarTicket }) {
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const responder = async (e) => {
    e.preventDefault()
    if (!texto.trim()) return
    setEnviando(true)
    const r = await alResponder(t.id, texto.trim())
    setEnviando(false)
    if (r.ok) setTexto('')
  }
  return (
    <Tarjeta>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><b>{t.codigo} · {t.asunto}</b><div className="text-xs text-texto-suave">{soporte ? `${t.empresa ?? t.autor} · ` : ''}{fechaHora(t.fecha)}</div></div>
        <Insignia tono={t.estado === TICKET.ABIERTO ? 'aviso' : t.estado === TICKET.RESPONDIDO ? 'info' : 'neutro'}>{t.estado}</Insignia>
      </div>
      <div className="mt-3 flex flex-col gap-2">
        {t.mensajes.map((m) => (
          <div key={m.id} className={`max-w-[80%] rounded-tarjeta px-3 py-2 text-sm ${m.de_jcb ? 'self-start bg-superficie-alt' : 'self-end bg-primario text-primario-texto'}`}>
            <div>{m.mensaje}</div>
            <div className={`mt-1 text-xs ${m.de_jcb ? 'text-texto-suave' : 'opacity-80'}`}>{m.autor} · {fechaHora(m.fecha)}</div>
          </div>
        ))}
      </div>
      {t.estado !== TICKET.CERRADO && (
        <form onSubmit={responder} className="mt-3 flex flex-wrap gap-2">
          <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={2000} placeholder="Escribe una respuesta…" aria-label={`Respuesta al ticket ${t.codigo}`}
            className="min-w-0 flex-1 rounded-control border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-primario" />
          <Boton type="submit" cargando={enviando} disabled={!texto.trim()}>Enviar</Boton>
          {soporte && <Boton variante="secundario" onClick={() => alCerrarTicket(t.id)}>Cerrar ticket</Boton>}
        </form>
      )}
    </Tarjeta>
  )
}

function ModalTicket({ abierto, alCerrar, alEnviar }) {
  const [v, setV] = useState({})
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  useEffect(() => { if (abierto) { setV({ asunto: '', mensaje: '' }); setErrores({}) } }, [abierto])
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await alEnviar(v)
    setEnviando(false)
    setErrores(r.errores)
    if (r.ok) alCerrar()
  }
  return (
    <Modal abierto={abierto} titulo="Nuevo ticket" alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-ticket" cargando={enviando}>Crear ticket</Boton></>}>
      <form id="form-ticket" onSubmit={enviar} className="flex flex-col gap-3">
        <Campo etiqueta="Asunto" required maxLength={160} value={v.asunto ?? ''} onChange={(e) => setV((x) => ({ ...x, asunto: e.target.value }))} error={errores.asunto} />
        <Campo etiqueta="Mensaje" como="textarea" rows={4} required maxLength={2000} value={v.mensaje ?? ''} onChange={(e) => setV((x) => ({ ...x, mensaje: e.target.value }))} error={errores.mensaje} />
      </form>
    </Modal>
  )
}
