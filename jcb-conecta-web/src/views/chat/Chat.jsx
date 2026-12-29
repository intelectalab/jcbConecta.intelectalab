import { ArrowLeft, MessageCircle, MessageSquareDashed, Reply, Send, Shield, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from '@/navegacion'
import BurbujaMensaje from '../../components/chat/BurbujaMensaje'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import Campo from '../../components/common/Campo'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import EstadoVacio from '../../components/common/EstadoVacio'
import Modal from '../../components/common/Modal'
import Insignia from '../../components/common/Insignia'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import { NombreCotizacion, NombreEmpresa, NombreProducto } from '../../components/vida/Enlaces'
import ImagenProducto from '../../components/vida/ImagenProducto'
import { Frases } from '../../components/vida/Opciones'
import { useAuth } from '../../context/AuthContext'
import useChat, { useAvisoContacto } from '../../hooks/useChat'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { monto } from '../../utils/formato'

/* Filtros y tarjetas dinámicas de la lista de conversaciones (la API las envía todas).
   La API no envía el tipo de referencia: se toma del código (CT- cotización, OC- orden, «Consulta» sin referencia). */
const TIPO = { COTIZACION: 'Cotización', ORDEN: 'Orden', CONSULTA: 'Consulta general' }
const tipo = (h) => (h.referencia?.startsWith('CT-') ? TIPO.COTIZACION : h.referencia?.startsWith('OC-') ? TIPO.ORDEN : TIPO.CONSULTA)
const DIAS_RECIENTE = 7
const FILTROS = [
  { clave: 'tipo', etiqueta: 'Tema', todos: 'Todos los temas', valor: tipo, opciones: Object.values(TIPO).map((t) => ({ value: t, label: t })) },
  { clave: 'empresa', etiqueta: 'Empresa', todos: 'Todas las empresas', valor: (h) => h.contraparte },
]
const TARJETAS = [
  { clave: 'recientes', prueba: (h) => Boolean(h.fecha) && Date.now() - new Date(h.fecha).getTime() <= DIAS_RECIENTE * 86400000 },
  { clave: 'te_toca', prueba: (h) => h.te_toca },
  { clave: 'sin_mensajes', prueba: (h) => !h.ultimo },
]
const TEXTO = (h) => [h.contraparte, h.referencia, h.ultimo, h.cotizacion?.producto]
const RAPIDAS = {
  comprador: ['¿Puedes bajar el plazo?', '¿Puedes poner mi etiqueta?', '¿Me envías una muestra?'],
  fabricante: ['Sí, podemos hacerlo.', '¿Qué tallas necesitas?', 'Te confirmo mañana.'],
}

export default function Chat() {
  const [params, setParams] = useSearchParams()
  const { usuario } = useAuth()
  const parte = usuario.empresa?.tipo
  const chat = useChat(params.get('hilo') ? Number(params.get('hilo')) : null)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [apelando, setApelando] = useState(null)
  const [motivo, setMotivo] = useState('')
  const caja = useRef(null)
  const cuadro = useRef(null)
  const aviso = useAvisoContacto(texto)
  const nombreApp = process.env.NEXT_PUBLIC_APP_NAME ?? 'JCB CONECTA'
  const f = useFiltrosLista(chat.hilos.datos, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: chat.hilos.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  // Solo se mueve la conversación, no la página.
  useEffect(() => { if (caja.current) caja.current.scrollTop = caja.current.scrollHeight }, [chat.hilo?.id, chat.hilo?.mensajes?.length])
  const escribir = (t) => { setTexto(t); cuadro.current?.focus() }
  const elegir = (id) => { setTexto(''); setParams(id ? { hilo: String(id) } : {}, { replace: true }) }

  const enviar = async (e) => {
    e.preventDefault()
    if (!texto.trim() || enviando) return
    setEnviando(true)
    try { await chat.enviar(texto.trim()); setTexto('') } catch { /* useChat ya mostró el aviso; el texto se conserva para reintentar */ } finally { setEnviando(false) }
  }

  return (
    <div>
      {/* En el celular, con una conversación abierta, se ve solo la conversación. */}
      <div className={chat.elegido ? 'max-md:hidden' : ''}>
        <EncabezadoPagina titulo="Chat protegido"
          descripcion={`Las conversaciones se mantienen dentro de ${nombreApp}. Los datos de contacto directo (teléfonos, correos, redes, enlaces) se retienen y pasan a revisión.`} />
        {!chat.hilos.error && (
          <>
            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
              <TarjetaIndicador etiqueta="Activas esta semana" icono={MessageCircle} detalle={`Con mensajes en los últimos ${DIAS_RECIENTE} días`} {...tarjeta('recientes')} />
              <TarjetaIndicador etiqueta="Te toca responder" icono={Reply} detalle="El último mensaje es de la otra parte" {...tarjeta('te_toca')} />
              <TarjetaIndicador etiqueta="Sin mensajes" icono={MessageSquareDashed} detalle="Abiertas, aún sin conversación" {...tarjeta('sin_mensajes')} />
            </div>
            <BarraFiltros f={f} placeholder="Buscar empresa, código o mensaje" />
          </>
        )}
      </div>
      <div className="grid grid-cols-1 overflow-hidden rounded-tarjeta border border-borde bg-superficie md:grid-cols-[minmax(0,2fr)_minmax(0,5fr)]">
        <aside className={`border-borde md:max-h-[70vh] md:overflow-y-auto md:border-r ${chat.elegido ? 'max-md:hidden' : ''}`} aria-label="Conversaciones">
          {chat.hilos.error ? <div className="p-3"><MensajeError mensaje={chat.hilos.error} alReintentar={chat.hilos.recargar} /></div> : !chat.hilos.datos ? <Cargando /> : !chat.hilos.datos.length ? <EstadoVacio mensaje="Todavía no tienes conversaciones." detalle="Inicia una desde la ficha de un producto o una cotización." />
            : !f.filtrados.length ? <EstadoVacio mensaje="Ninguna conversación coincide con los filtros." /> : (
            <ul className="divide-y divide-borde">
              {f.filtrados.map((h) => (
                <li key={h.id}>
                  <button type="button" onClick={() => elegir(h.id)} aria-current={chat.activo === h.id}
                    className={`flex w-full items-center gap-3 p-3 text-left text-sm transition hover:bg-acento/8 ${chat.activo === h.id ? 'md:bg-acento/10' : ''}`}>
                    <ImagenProducto src={h.cotizacion?.imagen} nombre={h.cotizacion?.producto} className="size-12 shrink-0 rounded-control" />
                    <span className="min-w-0 flex-1">
                      <b className="block break-words">{h.contraparte}</b>
                      <span className="block truncate text-texto-suave">{h.ultimo ?? 'Sin mensajes'}</span>
                      <span className="block break-words text-xs text-texto-suave">{h.referencia}{h.cotizacion && ` · ${h.cotizacion.producto}`}</span>
                    </span>
                    {h.te_toca && <span className="size-2.5 shrink-0 rounded-full bg-acento" role="img" aria-label="Te toca responder" title="Te toca responder" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
        <section className={`flex min-w-0 flex-col ${chat.elegido ? '' : 'max-md:hidden'}`} aria-label="Conversación">
          {!chat.activo ? <EstadoVacio mensaje="Selecciona una conversación" /> : !chat.hilo && chat.errorHilo ? <div className="p-3"><MensajeError mensaje={chat.errorHilo} alReintentar={chat.recargarHilo} /></div> : !chat.hilo ? <Cargando /> : (
            <>
              <CabeceraHilo hilo={chat.hilo} parte={parte} alVolver={() => elegir(null)} />
              <div ref={caja} className="flex h-[calc(100dvh-25rem)] min-h-64 md:h-[46vh] flex-col gap-3 overflow-y-auto p-4" aria-live="polite">
                <p className="mx-auto flex items-center gap-1.5 rounded-full bg-fondo px-3 py-1 text-center text-xs text-texto-suave"><Shield className="size-3.5 shrink-0" aria-hidden />Teléfonos, correos, redes y enlaces quedan retenidos por la seguridad de ambos</p>
                {chat.hilo.mensajes.length === 0 && <p className="m-auto text-sm text-texto-suave">Aún no hay mensajes. Escribe el primero.</p>}
                {chat.hilo.mensajes.map((m) => <BurbujaMensaje key={m.id} m={m} alApelar={(x) => { setMotivo(''); setApelando(x) }} />)}
              </div>
              {parte && (
                <div className="border-t border-borde p-3">
                  {aviso ? (
                    <div className="entra mb-2 flex flex-wrap items-center gap-2 rounded-control bg-aviso-fondo p-3 text-sm text-aviso" role="status">
                      <TriangleAlert className="size-4 shrink-0" aria-hidden />
                      <span className="min-w-0 flex-1 basis-56">Tu mensaje parece incluir un dato de contacto (<b>{aviso.motivo.toLowerCase()}</b>). Si lo envías así, quedará retenido hasta que JCB lo revise.</span>
                      <Boton tamano="sm" variante="secundario" onClick={() => escribir(aviso.limpio)}>Quitar ese dato</Boton>
                    </div>
                  ) : !texto && <Frases enFila className="mb-2" frases={RAPIDAS[parte]} alElegir={escribir} />}
                  <form className="flex items-end gap-2" onSubmit={enviar}>
                    <textarea ref={cuadro} rows={1} maxLength={2000} placeholder="Escribe un mensaje…" aria-label="Mensaje" value={texto} onChange={(e) => setTexto(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form.requestSubmit() } }}
                      className="field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-control border border-borde bg-superficie px-3 py-2.5 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" />
                    <Boton type="submit" className="h-11" icono={Send} cargando={enviando} disabled={!texto.trim()}>Enviar</Boton>
                  </form>
                </div>
              )}
            </>
          )}
        </section>
      </div>
      <Modal abierto={Boolean(apelando)} titulo="Apelar la retención" alCerrar={() => setApelando(null)}
        pie={<><Boton variante="secundario" onClick={() => setApelando(null)}>Cancelar</Boton><Boton disabled={!motivo.trim()} onClick={async () => { if (await chat.apelar(apelando.id, motivo)) setApelando(null) }}>Enviar apelación</Boton></>}>
        <p className="mb-2 text-sm text-texto-suave">«{apelando?.texto}»</p>
        <Campo como="textarea" rows={3} etiqueta="¿Por qué debería publicarse?" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        <p className="mt-2 text-xs text-texto-suave">Si JCB acepta la apelación, el mensaje se publica con los datos de contacto ocultos.</p>
      </Modal>
    </div>
  )
}

/** De qué se conversa: producto, cantidad, precio y estado de la cotización, siempre a la vista. */
function CabeceraHilo({ hilo: h, parte, alVolver }) {
  const q = h.cotizacion
  return (
    <header className="flex items-center gap-3 border-b border-borde bg-fondo p-3">
      <Boton className="md:hidden" tamano="sm" variante="secundario" icono={ArrowLeft} aria-label="Volver a las conversaciones" onClick={alVolver} />
      {q && <ImagenProducto src={q.imagen} nombre={q.producto} className="size-12 shrink-0 rounded-control max-sm:hidden" />}
      <div className="min-w-0 flex-1 text-sm">
        <NombreEmpresa tipo={parte === 'comprador' ? 'fabricante' : 'comprador'} id={h.contraparte_id} className="font-semibold">{h.contraparte}</NombreEmpresa>
        <div className="text-texto-suave">{q ? <><NombreCotizacion id={q.id}>{q.codigo}</NombreCotizacion> · {q.cantidad.toLocaleString('es-PE')} u. de <NombreProducto id={q.producto_id}>{q.producto}</NombreProducto>{q.precio !== null && ` · ${monto(q.precio)} c/u`}</> : h.referencia}</div>
      </div>
      {q && <Insignia>{q.estado}</Insignia>}
    </header>
  )
}
