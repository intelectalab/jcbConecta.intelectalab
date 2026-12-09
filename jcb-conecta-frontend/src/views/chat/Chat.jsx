import { FileText, Lock, MessageCircle, MessageSquareDashed, Send, ShieldCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import BurbujaMensaje from '../../components/chat/BurbujaMensaje'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import Campo from '../../components/common/Campo'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import EstadoVacio from '../../components/common/EstadoVacio'
import Modal from '../../components/common/Modal'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import useChat from '../../hooks/useChat'
import useFiltrosLista from '../../hooks/useFiltrosLista'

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
  { clave: 'ordenes', prueba: (h) => tipo(h) === TIPO.ORDEN },
  { clave: 'sin_mensajes', prueba: (h) => !h.ultimo },
]
const TEXTO = (h) => [h.contraparte, h.referencia, h.ultimo]

export default function Chat() {
  const [params] = useSearchParams()
  const chat = useChat(params.get('hilo') ? Number(params.get('hilo')) : null)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [apelando, setApelando] = useState(null)
  const [motivo, setMotivo] = useState('')
  const fin = useRef(null)
  const nombreApp = import.meta.env.VITE_APP_NAME ?? 'JCB CONECTA'
  const f = useFiltrosLista(chat.hilos.datos, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: chat.hilos.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  useEffect(() => { fin.current?.scrollIntoView({ block: 'end' }) }, [chat.hilo?.mensajes?.length])

  const enviar = async (e) => {
    e.preventDefault()
    if (!texto.trim()) return
    setEnviando(true)
    try { await chat.enviar(texto.trim()); setTexto('') } catch { /* useChat ya mostró el aviso; el texto se conserva para reintentar */ } finally { setEnviando(false) }
  }

  return (
    <div>
      <EncabezadoPagina titulo="Chat protegido"
        descripcion={`Las conversaciones se mantienen dentro de ${nombreApp}. Los datos de contacto directo (teléfonos, correos, redes, enlaces) se retienen y pasan a revisión.`} />
      {!chat.hilos.error && (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
            <TarjetaIndicador etiqueta="Activas esta semana" icono={MessageCircle} detalle={`Con mensajes en los últimos ${DIAS_RECIENTE} días`} {...tarjeta('recientes')} />
            <TarjetaIndicador etiqueta="Sobre una orden" icono={FileText} detalle="Seguimiento de tus órdenes" {...tarjeta('ordenes')} />
            <TarjetaIndicador etiqueta="Sin mensajes" icono={MessageSquareDashed} detalle="Abiertas, aún sin conversación" {...tarjeta('sin_mensajes')} />
          </div>
          <BarraFiltros f={f} placeholder="Buscar empresa, código o mensaje" />
        </>
      )}
      <div className="grid min-h-[60vh] gap-4 md:grid-cols-[280px_1fr]">
        <aside className="rounded-tarjeta border border-borde bg-superficie">
          {chat.hilos.error ? <div className="p-3"><MensajeError mensaje={chat.hilos.error} alReintentar={chat.hilos.recargar} /></div> : !chat.hilos.datos ? <Cargando /> : !chat.hilos.datos.length ? <EstadoVacio mensaje="Sin conversaciones" detalle="Inicia una desde la ficha de un producto o una cotización." />
            : !f.filtrados.length ? <EstadoVacio mensaje="Ninguna conversación coincide con los filtros." /> : (
            <ul className="divide-y divide-borde">
              {f.filtrados.map((h) => (
                <li key={h.id}>
                  <button type="button" onClick={() => chat.elegir(h.id)} aria-current={chat.activo === h.id}
                    className={`w-full px-3 py-2 text-left ${chat.activo === h.id ? 'bg-superficie-alt' : 'hover:bg-superficie-alt'}`}>
                    <div className="truncate text-sm font-medium">{h.contraparte}</div>
                    <div className="truncate text-xs text-texto-suave">{h.referencia}{h.ultimo ? ` · ${h.ultimo}` : ''}</div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
        <section className="flex flex-col rounded-tarjeta border border-borde bg-superficie">
          {!chat.activo ? <EstadoVacio mensaje="Selecciona una conversación" /> : !chat.hilo && chat.errorHilo ? <div className="p-3"><MensajeError mensaje={chat.errorHilo} alReintentar={chat.recargarHilo} /></div> : !chat.hilo ? <Cargando /> : (
            <>
              <header className="flex items-center justify-between border-b border-borde px-4 py-3">
                <div><b>{chat.hilo.contraparte}</b><div className="text-xs text-texto-suave">Ref. {chat.hilo.referencia}</div></div>
                <span className="inline-flex items-center gap-1 text-xs text-texto-suave"><Lock className="size-3" aria-hidden />Chat protegido</span>
              </header>
              <div className="flex max-h-[50vh] flex-1 flex-col gap-3 overflow-y-auto p-4">
                {chat.hilo.mensajes.length === 0 && <EstadoVacio mensaje="Aún no hay mensajes. Escribe el primero." />}
                {chat.hilo.mensajes.map((m) => <BurbujaMensaje key={m.id} m={m} alApelar={(x) => { setMotivo(''); setApelando(x) }} />)}
                <div ref={fin} />
              </div>
              <p className="flex items-center gap-1 border-t border-borde px-4 py-2 text-xs text-texto-suave"><ShieldCheck className="size-3" aria-hidden />No compartas teléfonos, correos, redes ni enlaces: esos mensajes se retienen para revisión.</p>
              <form className="flex gap-2 px-4 pb-4" onSubmit={enviar}>
                <input className="h-10 flex-1 rounded-control border border-borde px-3 text-sm" placeholder="Escribe un mensaje…" aria-label="Mensaje"
                  value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={2000} />
                <Boton type="submit" icono={Send} cargando={enviando} disabled={!texto.trim()}>Enviar</Boton>
              </form>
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
