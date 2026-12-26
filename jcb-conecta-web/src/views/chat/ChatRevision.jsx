import { CheckCircle2, Clock, MessageSquareWarning, ShieldBan } from 'lucide-react'
import BurbujaMensaje from '../../components/chat/BurbujaMensaje'
import Boton from '../../components/common/Boton'
import BarraFiltros from '../../components/common/BarraFiltros'
import BotonActualizar from '../../components/common/BotonActualizar'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import { useRevisionChat } from '../../hooks/useChat'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { fechaHora } from '../../utils/formato'
import { CHAT_APELACION, CHAT_MENSAJE } from '../../utils/estados'
import Par from '../../components/common/Par'

/* Mensajes retenidos (la API envía los 100 más recientes, primero los pendientes): filtros y tarjetas dinámicas en el navegador. */
const FILTROS = [
  { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (m) => m.estado },
  { clave: 'motivo', etiqueta: 'Motivo', todos: 'Todos los motivos', valor: (m) => m.motivo },
  { clave: 'emisor', etiqueta: 'Emisor', todos: 'Comprador y fabricante', valor: (m) => m.emisor },
  { clave: 'empresa', etiqueta: 'Empresa', todos: 'Todas las empresas', valor: (m) => m.empresa },
]
const TARJETAS = [
  { clave: 'por_revisar', prueba: (m) => m.estado === CHAT_MENSAJE.PENDIENTE },
  { clave: 'apelados', prueba: (m) => m.apelacion?.estado === CHAT_APELACION.PENDIENTE },
  { clave: 'aprobados', prueba: (m) => m.estado === CHAT_MENSAJE.APROBADO },
  { clave: 'bloqueados', prueba: (m) => m.estado === CHAT_MENSAJE.BLOQUEADO },
]
const TEXTO = (m) => [m.texto, m.empresa, m.referencia, m.motivo]

const FILTROS_APELACION = [
  { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (a) => a.estado },
  { clave: 'emisor', etiqueta: 'Emisor', todos: 'Comprador y fabricante', valor: (a) => a.emisor },
]
const TEXTO_APELACION = (a) => [a.texto, a.motivo, a.referencia]

const FILTROS_HILO = [
  { clave: 'comprador', etiqueta: 'Comprador', todos: 'Todos los compradores', valor: (h) => h.comprador },
  { clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes', valor: (h) => h.fabricante },
]
const TEXTO_HILO = (h) => [h.comprador, h.fabricante, h.referencia]

export default function ChatRevision() {
  const r = useRevisionChat()
  const { hilo, verHilo, revisarMensaje, resolverApelacion } = r
  const pendientes = r.datos?.apelaciones.filter((a) => a.estado === CHAT_APELACION.PENDIENTE).length ?? 0
  const f = useFiltrosLista(r.datos?.retenidos, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const fa = useFiltrosLista(r.datos?.apelaciones, { filtros: FILTROS_APELACION, texto: TEXTO_APELACION })
  const fh = useFiltrosLista(r.datos?.conversaciones, { filtros: FILTROS_HILO, texto: TEXTO_HILO })
  const tarjeta = (clave) => ({ valor: r.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina titulo="Chat · revisión de mensajes"
        descripcion="Mensajes retenidos automáticamente por contener datos de contacto directo. Aprobar publica el mensaje con los datos ocultos."
        acciones={<BotonActualizar alActualizar={r.recargar} cargando={r.cargando} />} />
      {r.error && <MensajeError mensaje={r.error} alReintentar={r.recargar} />}
      {!r.datos ? <Cargando /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Por revisar" icono={Clock} detalle="Retenidos, esperan tu decisión" {...tarjeta('por_revisar')} />
            <TarjetaIndicador etiqueta="Con apelación pendiente" icono={MessageSquareWarning} detalle="El usuario pidió revisarlo" {...tarjeta('apelados')} />
            <TarjetaIndicador etiqueta="Aprobados" icono={CheckCircle2} detalle="Publicados con datos ocultos" {...tarjeta('aprobados')} />
            <TarjetaIndicador etiqueta="Bloqueados" icono={ShieldBan} detalle="No se publicaron" {...tarjeta('bloqueados')} />
          </div>
          <Tarjeta titulo="Mensajes retenidos">
            <BarraFiltros f={f} placeholder="Buscar texto, empresa o referencia" />
            {!f.filtrados.length ? <EstadoVacio mensaje={f.activos ? 'Ningún mensaje coincide con los filtros' : 'Sin mensajes retenidos'} /> : (
              <ul className="divide-y divide-borde">
                {f.filtrados.map((m) => (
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
            <BarraFiltros f={fa} placeholder="Buscar apelación" />
            {!fa.filtrados.length ? <EstadoVacio mensaje={fa.activos ? 'Ninguna apelación coincide con los filtros' : 'Sin apelaciones'} /> : (
              <ul className="divide-y divide-borde">
                {fa.filtrados.map((a) => (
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
            <BarraFiltros f={fh} placeholder="Buscar empresa o referencia" />
            {!fh.filtrados.length ? <EstadoVacio mensaje={fh.activos ? 'Ninguna conversación coincide con los filtros' : 'Sin conversaciones'} /> : (
              <ul className="divide-y divide-borde">
                {fh.filtrados.map((h) => (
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
