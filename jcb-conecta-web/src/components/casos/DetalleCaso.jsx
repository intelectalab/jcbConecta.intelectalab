import { ArrowLeft, CheckCircle2, Paperclip, Search, Send, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Link } from '@/navegacion'
import { useCaso } from '../../hooks/useCasos'
import { useRutaModulo } from '../../hooks/useRutas'
import { CASO, CASO_TIPO, TONO_PRIORIDAD } from '../../utils/estados'
import { fecha, fechaHora, monto } from '../../utils/formato'
import { ACEPTA_ARCHIVO } from '../../utils/limitesArchivo'
import Boton from '../common/Boton'
import Cargando from '../common/Cargando'
import Campo from '../common/Campo'
import Insignia from '../common/Insignia'
import MensajeError from '../common/MensajeError'
import Modal from '../common/Modal'
import Tarjeta from '../common/Tarjeta'
import { ModalTexto } from '../ordenes/ModalesOrden'
import { NombreEmpresa } from '../vida/Enlaces'

const PARTE = { comprador: 'Comprador', fabricante: 'Fabricante', jcb: 'JCB' }

/** Detalle de un caso: datos, cancelación, conversación y acciones según la API (acciones). */
export default function DetalleCaso({ id, alVolver }) {
  const c = useCaso(id)
  const [modal, setModal] = useState(null)
  const cerrar = () => setModal(null)
  const rutaOrdenes = useRutaModulo('ordenes', 'mis_ordenes')

  if (c.caso.error) return <MensajeError mensaje={c.caso.error} alReintentar={c.caso.recargar} />
  const k = c.caso.datos
  if (!k) return <Cargando />
  const a = k.acciones
  const cancelacion = k.tipo === CASO_TIPO.CANCELACION

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="titular-pagina flex flex-wrap items-center gap-2 text-2xl leading-tight">{k.codigo} · {k.tipo} <Insignia>{k.estado}</Insignia></h1>
          <p className="mt-1 text-sm text-texto-suave">
            Orden {rutaOrdenes ? <Link className="font-medium text-acento-fuerte underline underline-offset-2" to={`${rutaOrdenes}/${k.orden.id}`}>{k.orden.codigo}</Link> : k.orden.codigo}
            {k.orden.cancelada && ' (cancelada)'} · <NombreEmpresa tipo="comprador" id={k.comprador_id}>{k.comprador}</NombreEmpresa> → <NombreEmpresa tipo="fabricante" id={k.fabricante_id}>{k.fabricante}</NombreEmpresa>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Boton variante="secundario" icono={ArrowLeft} onClick={alVolver}>Casos</Boton>
          {a.analizar && <Boton variante="secundario" icono={Search} onClick={() => setModal('analizar')}>Analizar</Boton>}
          {a.cerrar && <Boton variante="secundario" icono={XCircle} onClick={() => setModal('rechazar')}>Rechazar</Boton>}
          {a.cerrar && <Boton icono={CheckCircle2} onClick={() => setModal('resolver')}>Resolver</Boton>}
          {a.rechazar_cancelacion && <Boton variante="secundario" icono={XCircle} onClick={() => setModal('rechazar_cancelacion')}>Rechazar cancelación</Boton>}
          {a.aprobar_cancelacion && <Boton icono={CheckCircle2} onClick={() => setModal('aprobar_cancelacion')}>Aprobar cancelación</Boton>}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 rounded-tarjeta border border-borde bg-superficie p-4 text-sm md:grid-cols-4">
        <div><dt className="text-xs text-texto-suave">Sobre</dt><dd className="font-semibold">{k.asunto ?? k.tipo}</dd></div>
        <div><dt className="text-xs text-texto-suave">Prioridad</dt><dd><Insignia tono={TONO_PRIORIDAD[k.prioridad]}>{k.prioridad}</Insignia></dd></div>
        {k.cantidad_afectada && <div><dt className="text-xs text-texto-suave">Unidades afectadas</dt><dd className="font-semibold">{k.cantidad_afectada.toLocaleString('es-PE')}</dd></div>}
        <div><dt className="text-xs text-texto-suave">Abierto por</dt><dd className="font-semibold">{PARTE[k.abierto_por]}{k.autor ? ` · ${k.autor}` : ''}</dd></div>
        <div><dt className="text-xs text-texto-suave">Fecha</dt><dd className="font-semibold">{fecha(k.fecha)}</dd></div>
        <div><dt className="text-xs text-texto-suave">Responder hasta</dt><dd className={`font-semibold ${k.vencido ? 'text-peligro' : ''}`}>{fecha(k.plazo)}{k.vencido && ' · vencido'}</dd></div>
        <div><dt className="text-xs text-texto-suave">Área responsable</dt><dd className="font-semibold">{k.area ?? 'Sin asignar'}</dd></div>
      </dl>

      <div className="grid gap-4 lg:grid-cols-2">
        <Tarjeta titulo="Motivo"><p className="whitespace-pre-line text-sm">{k.motivo}</p></Tarjeta>
        {cancelacion && (
          <Tarjeta titulo="Cancelación de la orden">
            <ul className="flex flex-col gap-2 text-sm">
              <li>{k.requiere_fabricante
                ? <>La producción ya se inició: el fabricante debe aceptar. Respuesta: <b>{k.fabricante_acepta === null ? 'pendiente' : (k.fabricante_acepta ? 'acepta' : 'no acepta')}</b></>
                : 'La producción no se inició: la decide JCB.'}</li>
              {k.reembolso && (
                <li className="rounded-control bg-superficie-alt p-3">
                  {k.reembolso.anticipo
                    ? <>Anticipo {k.reembolso.anticipo}: {monto(k.reembolso.monto_anticipo)}{k.reembolso.pagado_taller > 0 && <> · pagado al taller: {monto(k.reembolso.pagado_taller)}</>}
                      {k.reembolso.asume_jcb > 0 && <div className="mt-1 text-aviso">Ese pago no se descuenta porque la producción no se inició: si se aprueba, JCB asume {monto(k.reembolso.asume_jcb)} o lo recupera del taller.</div>}
                      <div className="mt-1">Reembolso si se aprueba hoy: <b>{monto(k.reembolso.reembolso)}</b></div></>
                    : 'La orden no tiene un anticipo confirmado: no hay nada que reembolsar.'}
                </li>
              )}
              {k.monto_reembolso !== null && <li>Reembolso aprobado: <b>{monto(k.monto_reembolso)}</b></li>}
            </ul>
            {a.responder_cancelacion && (
              <div className="mt-3 flex flex-wrap gap-2">
                <Boton tamano="sm" onClick={() => setModal('fab_acepta')}>Aceptar la cancelación</Boton>
                <Boton tamano="sm" variante="secundario" onClick={() => setModal('fab_rechaza')}>No aceptar</Boton>
              </div>
            )}
          </Tarjeta>
        )}
        {k.resolucion && (
          <Tarjeta titulo={k.estado === CASO.RECHAZADO ? 'Respuesta de JCB: rechazado' : 'Respuesta de JCB'}>
            <p className="whitespace-pre-line text-sm">{k.resolucion}</p>
            <p className="mt-1 text-xs text-texto-suave">{fechaHora(k.resuelto_at)}</p>
          </Tarjeta>
        )}
      </div>

      <Tarjeta titulo="Conversación">
        {!k.mensajes.length ? <p className="text-sm text-texto-suave">Aún no hay mensajes.</p> : (
          <ul className="flex flex-col gap-3">
            {k.mensajes.map((m) => (
              <li key={m.id} className={`max-w-[85%] rounded-tarjeta border border-borde p-3 text-sm ${m.parte === 'jcb' ? 'self-start bg-superficie-alt' : 'self-end bg-superficie'}`}>
                <div className="mb-1 text-xs text-texto-suave">{PARTE[m.parte]}{m.autor ? ` · ${m.autor}` : ''} · {fechaHora(m.fecha)}</div>
                <p className="whitespace-pre-line">{m.texto}</p>
                {m.adjunto && (
                  <button type="button" className="mt-2 inline-flex items-center gap-1 text-xs text-acento-fuerte underline underline-offset-2" onClick={() => c.abrirAdjunto(m)}>
                    <Paperclip className="size-3" aria-hidden />{m.adjunto.nombre}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {a.responder && <FormularioMensaje alEnviar={c.responder} />}
      </Tarjeta>

      <ModalAnalizar abierto={modal === 'analizar'} areas={k.areas} actual={k.area} alCerrar={cerrar} alEnviar={c.analizar} />
      <ModalTexto abierto={modal === 'resolver'} titulo={`Resolver ${k.codigo}`} etiqueta="Respuesta para las partes" textoBoton="Marcar como resuelto"
        alEnviar={(t) => c.cerrar(CASO.RESUELTO, t)} alCerrar={cerrar} />
      <ModalTexto abierto={modal === 'rechazar'} titulo={`Rechazar ${k.codigo}`} etiqueta="Motivo del rechazo" textoBoton="Rechazar"
        alEnviar={(t) => c.cerrar(CASO.RECHAZADO, t)} alCerrar={cerrar} />
      <ModalTexto abierto={modal === 'aprobar_cancelacion'} titulo={`Cancelar la orden ${k.orden.codigo}`} etiqueta="Respuesta para las partes" textoBoton="Aprobar y cancelar la orden"
        ayuda={k.reembolso?.anticipo ? `La orden queda cancelada y el anticipo pasa a Reembolsado por ${monto(k.reembolso.reembolso)}. No se puede deshacer.` : 'La orden queda cancelada. No se puede deshacer.'}
        alEnviar={c.aprobarCancelacion} alCerrar={cerrar} />
      <ModalTexto abierto={modal === 'rechazar_cancelacion'} titulo="Rechazar la cancelación" etiqueta="Motivo del rechazo" textoBoton="Rechazar"
        alEnviar={c.rechazarCancelacion} alCerrar={cerrar} />
      <ModalTexto abierto={modal === 'fab_acepta'} titulo="Aceptar la cancelación" etiqueta="Comentario para JCB" textoBoton="Aceptar"
        ayuda="Al aceptar, JCB puede aprobar la cancelación. Se descuenta lo que JCB ya te pagó." alEnviar={(t) => c.responderCancelacion(true, t)} alCerrar={cerrar} />
      <ModalTexto abierto={modal === 'fab_rechaza'} titulo="No aceptar la cancelación" etiqueta="Motivo" textoBoton="No aceptar"
        alEnviar={(t) => c.responderCancelacion(false, t)} alCerrar={cerrar} />
    </div>
  )
}

function FormularioMensaje({ alEnviar }) {
  const [texto, setTexto] = useState('')
  const [adjunto, setAdjunto] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [clave, setClave] = useState(0)
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const ok = await alEnviar({ texto: texto.trim(), adjunto })
    setEnviando(false)
    if (ok) { setTexto(''); setAdjunto(null); setClave((n) => n + 1) }
  }
  return (
    <form onSubmit={enviar} className="mt-4 flex flex-col gap-2 border-t border-borde pt-4">
      <Campo como="textarea" rows={3} maxLength={2000} etiqueta="Escribe un mensaje" value={texto} onChange={(e) => setTexto(e.target.value)}
        ayuda="No incluyas datos de contacto directo." />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <input key={clave} type="file" accept={ACEPTA_ARCHIVO.evidencia} aria-label="Adjuntar evidencia" className="text-xs" onChange={(e) => setAdjunto(e.target.files?.[0] ?? null)} />
        <Boton type="submit" icono={Send} cargando={enviando} disabled={!texto.trim()}>Enviar</Boton>
      </div>
    </form>
  )
}

function ModalAnalizar({ abierto, areas, actual, alCerrar, alEnviar }) {
  const [area, setArea] = useState('')
  const [enviando, setEnviando] = useState(false)
  const enviar = async () => {
    setEnviando(true)
    const ok = await alEnviar(area)
    setEnviando(false)
    if (ok) alCerrar()
  }
  return (
    <Modal abierto={abierto} titulo="Analizar el caso" alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton cargando={enviando} onClick={enviar}>Pasar a «En análisis»</Boton></>}>
      <Campo etiqueta="Área responsable" ayuda="El caso queda «En análisis» y se avisa a las partes.">
        <select aria-label="Área responsable" className="rounded-control border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" value={area} onChange={(e) => setArea(e.target.value)}>
          <option value="">Mantener: {actual ?? 'sin asignar'}</option>
          {areas.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
        </select>
      </Campo>
    </Modal>
  )
}
