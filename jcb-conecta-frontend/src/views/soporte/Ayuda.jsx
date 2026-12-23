import { CheckCircle2, ChevronDown, Circle, Inbox, MessageSquareReply, Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import BarraFiltros from '../../components/common/BarraFiltros'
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
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import Asistente from '../../components/soporte/Asistente'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { useAyuda } from '../../hooks/useSoporte'
import { fechaHora } from '../../utils/formato'
import { PRIORIDADES, TICKET, TONO_PRIORIDAD } from '../../utils/estados'

/* Búsqueda en preguntas frecuentes; filtros y tarjetas dinámicas de tickets (la API envía todos los tickets visibles). */
const TEXTO_FAQ = (f) => [f.pregunta, f.respuesta]
const FILTRO_ESTADO = { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (t) => t.estado,
  opciones: Object.values(TICKET).map((e) => ({ value: e, label: e })) }
const FILTRO_EMPRESA = { clave: 'empresa', etiqueta: 'Empresa', todos: 'Todas las empresas', valor: (t) => t.empresa ?? t.autor }
const FILTRO_AREA = { clave: 'area', etiqueta: 'Área', todos: 'Todas las áreas', valor: (t) => t.area }
const FILTRO_PRIORIDAD = { clave: 'prioridad', etiqueta: 'Prioridad', todos: 'Todas las prioridades', valor: (t) => t.prioridad, opciones: PRIORIDADES.map((v) => ({ value: v, label: v })) }
const TARJETAS_TICKET = [
  { clave: 'abiertos', prueba: (t) => t.estado === TICKET.ABIERTO },
  { clave: 'respondidos', prueba: (t) => t.estado === TICKET.RESPONDIDO },
  { clave: 'cerrados', prueba: (t) => t.estado === TICKET.CERRADO },
]
const TEXTO_TICKET = (t) => [t.codigo, t.asunto, t.area, t.orden?.codigo, t.empresa, t.autor, ...t.mensajes.map((m) => m.mensaje)]

/** Ayuda y soporte (empresas) y Soporte (tickets) para JCB: preguntas frecuentes, primeros pasos y tickets. */
export default function Ayuda() {
  const { lista, alternarPaso, abrirTicket, responderTicket, cerrarTicket } = useAyuda()
  const d = lista.datos
  const [pestana, setPestana] = useState(null)
  const [abierta, setAbierta] = useState(null)
  const [nuevo, setNuevo] = useState(false)
  const soporte = Boolean(d?.soporte)
  const filtrosTicket = useMemo(() => (soporte ? [FILTRO_ESTADO, FILTRO_AREA, FILTRO_PRIORIDAD, FILTRO_EMPRESA] : [FILTRO_ESTADO, FILTRO_AREA]), [soporte])
  const faq = useFiltrosLista(d?.faq, { texto: TEXTO_FAQ })
  const tk = useFiltrosLista(d?.tickets, { filtros: filtrosTicket, tarjetas: TARJETAS_TICKET, texto: TEXTO_TICKET })
  const tarjeta = (clave) => ({ valor: tk.conteos[clave], activa: tk.tarjeta === clave, alSeleccionar: () => tk.elegirTarjeta(clave) })
  if (lista.error) return <MensajeError mensaje={lista.error} alReintentar={lista.recargar} />
  if (!d) return <Cargando />
  const activa = pestana ?? (d.soporte ? 'tickets' : 'asistente')
  const hechos = d.primeros_pasos.filter((p) => p.completado).length

  return (
    <div>
      <EncabezadoPagina titulo={d.soporte ? 'Soporte (tickets)' : 'Ayuda y soporte'} descripcion={d.soporte ? "Preguntas frecuentes, guía de inicio y tickets de las empresas." : "Pregunta al asistente, revisa las preguntas frecuentes o escribe al equipo de JCB."}
        acciones={<><BotonActualizar alActualizar={lista.recargar} cargando={lista.cargando} />{!d.soporte && <Boton icono={Plus} onClick={() => setNuevo(true)}>Nuevo ticket</Boton>}</>} />
      <Pestanas activa={activa} alCambiar={setPestana} opciones={[...(d.soporte ? [] : [{ clave: 'asistente', etiqueta: 'Asistente' }]),
        { clave: 'faq', etiqueta: 'Preguntas frecuentes' }, { clave: 'pasos', etiqueta: 'Primeros pasos' },
        { clave: 'tickets', etiqueta: d.soporte ? 'Tickets de soporte' : 'Mis tickets' }]} />
      {activa === 'asistente' && <Asistente alDerivar={lista.recargar} />}
      {activa === 'faq' && (
        <Tarjeta>
          <BarraFiltros f={faq} placeholder="Buscar en las preguntas" />
          {!faq.filtrados.length ? <EstadoVacio mensaje="Ninguna pregunta coincide con la búsqueda. Si no encuentras tu respuesta, crea un ticket." /> : (
            <ul className="flex flex-col divide-y divide-borde">
              {faq.filtrados.map((f) => {
                const abierto = abierta === f.pregunta
                return (
                  <li key={f.pregunta}>
                    <button type="button" aria-expanded={abierto} onClick={() => setAbierta(abierta === f.pregunta ? null : f.pregunta)} className="flex w-full items-center justify-between gap-3 py-3 text-left text-sm font-medium">
                      {f.pregunta}<ChevronDown className={`size-4 shrink-0 transition ${abierto ? 'rotate-180' : ''}`} aria-hidden />
                    </button>
                    {abierto && <p className="pb-3 text-sm text-texto-suave">{f.respuesta}</p>}
                  </li>
                )
              })}
            </ul>
          )}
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
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
            <TarjetaIndicador etiqueta={d.soporte ? 'Por responder' : 'Esperan respuesta'} icono={Inbox} detalle={d.soporte ? 'Abiertos, sin respuesta de soporte' : 'Soporte aún no responde'} {...tarjeta('abiertos')} />
            <TarjetaIndicador etiqueta="Respondidos" icono={MessageSquareReply} detalle={d.soporte ? 'Esperan a la empresa' : 'Soporte te respondió'} {...tarjeta('respondidos')} />
            <TarjetaIndicador etiqueta="Cerrados" icono={CheckCircle2} detalle="Ya resueltos" {...tarjeta('cerrados')} />
          </div>
          <BarraFiltros f={tk} placeholder={d.soporte ? 'Buscar ticket, empresa o mensaje' : 'Buscar ticket o mensaje'} />
          {!tk.filtrados.length ? <EstadoVacio mensaje="Ningún ticket coincide con los filtros." /> : (
            <div className="flex flex-col gap-3">
              {tk.filtrados.map((t) => <TicketTarjeta key={t.id} t={t} soporte={d.soporte} alResponder={responderTicket} alCerrarTicket={cerrarTicket} />)}
            </div>
          )}
        </>
      ))}
      <ModalTicket abierto={nuevo} alCerrar={() => setNuevo(false)} alEnviar={abrirTicket} areas={d.areas} prioridades={d.prioridades} ordenes={d.ordenes} />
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
        <div><b>{t.codigo} · {t.asunto}</b><div className="text-xs text-texto-suave">{soporte ? `${t.empresa ?? t.autor} · ` : ''}{fechaHora(t.fecha)} · {t.area}{t.orden ? ` · Orden ${t.orden.codigo}` : ''}</div></div>
        <div className="flex gap-1.5"><Insignia tono={TONO_PRIORIDAD[t.prioridad]}>Prioridad {t.prioridad.toLowerCase()}</Insignia><Insignia tono={t.estado === TICKET.ABIERTO ? 'aviso' : t.estado === TICKET.RESPONDIDO ? 'info' : 'neutro'}>{t.estado}</Insignia></div>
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

function ModalTicket({ abierto, alCerrar, alEnviar, areas, prioridades, ordenes }) {
  const [v, setV] = useState({})
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  useEffect(() => { if (abierto) { setV({ asunto: '', mensaje: '', area: '', prioridad: 'Media', orden_id: '' }); setErrores({}) } }, [abierto])
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await alEnviar({ ...v, orden_id: v.orden_id || null })
    setEnviando(false)
    setErrores(r.errores)
    if (r.ok) alCerrar()
  }
  return (
    <Modal abierto={abierto} titulo="Nuevo ticket" alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-ticket" cargando={enviando}>Crear ticket</Boton></>}>
      <form id="form-ticket" onSubmit={enviar} className="flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo etiqueta="¿A qué área va?" required opciones={[{ value: '', label: 'Elige…' }, ...areas]} value={v.area ?? ''} onChange={(e) => setV((x) => ({ ...x, area: e.target.value }))} error={errores.area} />
          <Campo etiqueta="Prioridad" opciones={prioridades} value={v.prioridad ?? 'Media'} onChange={(e) => setV((x) => ({ ...x, prioridad: e.target.value }))} error={errores.prioridad} />
        </div>
        {ordenes.length > 0 && (
          <Campo etiqueta="Orden relacionada (opcional)" opciones={[{ value: '', label: 'Ninguna' }, ...ordenes.map((o) => ({ value: o.id, label: o.codigo }))]}
            value={v.orden_id ?? ''} onChange={(e) => setV((x) => ({ ...x, orden_id: e.target.value }))} error={errores.orden_id} ayuda="Si es un reclamo por la mercadería, ábrelo en «Reclamos y devoluciones»." />
        )}
        <Campo etiqueta="Asunto" required maxLength={160} value={v.asunto ?? ''} onChange={(e) => setV((x) => ({ ...x, asunto: e.target.value }))} error={errores.asunto} />
        <Campo etiqueta="Mensaje" como="textarea" rows={4} required placeholder="Cuéntanos qué hiciste, qué esperabas y qué pasó." maxLength={2000} value={v.mensaje ?? ''} onChange={(e) => setV((x) => ({ ...x, mensaje: e.target.value }))} error={errores.mensaje} />
      </form>
    </Modal>
  )
}
