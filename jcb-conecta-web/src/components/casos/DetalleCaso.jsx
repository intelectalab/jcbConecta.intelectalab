import { ArrowLeft, CheckCircle2, Clock3, Factory, Handshake, MessageSquare, Paperclip, RotateCcw, Search, Send, ShieldCheck, ShoppingBag, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Link } from '@/navegacion'
import { useCaso } from '../../hooks/useCasos'
import { useRutaModulo } from '../../hooks/useRutas'
import { useAuth } from '../../context/AuthContext'
import { celebrar } from '../../utils/celebrar'
import { ASUNTO_DEMORA, CASO, CASO_TIPO, SOLUCION, TONO_PRIORIDAD } from '../../utils/estados'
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
import { rolDe } from '../../utils/turnos'
import { NombreEmpresa, NombreProducto } from '../vida/Enlaces'
import HiloTurno from '../vida/HiloTurno'
import ImagenProducto from '../vida/ImagenProducto'
import Opciones from '../vida/Opciones'

const PARTE = { comprador: 'Comprador', fabricante: 'Fabricante', jcb: 'JCB' }
const ICONO_PARTE = { comprador: ShoppingBag, fabricante: Factory, jcb: ShieldCheck }

/** Quién debe actuar y qué debe hacer. */
function turnoDe(k) {
  if (!k.espera) return null
  if (k.tipo === CASO_TIPO.CANCELACION) return { rol: k.espera, tarea: k.espera === 'fabricante' ? 'aceptar o no la cancelación.' : 'aprobar o rechazar la cancelación.' }
  if (k.espera === 'fabricante') return { rol: 'fabricante', tarea: 'proponer una solución.' }
  return { rol: 'jcb', tarea: k.propuesta ? 'revisar la propuesta y decidir.' : k.tipo === CASO_TIPO.RECLAMO && k.abierto_por !== 'fabricante' ? 'pedir una solución al fabricante o decidir.' : 'revisar y decidir.' }
}

/** Detalle de un caso: datos, cancelación, conversación y acciones según la API (acciones). */
export default function DetalleCaso({ id, alVolver }) {
  const c = useCaso(id)
  const miRol = rolDe(useAuth().usuario)
  const [modal, setModal] = useState(null)
  const cerrar = () => setModal(null)
  const rutaOrdenes = useRutaModulo('ordenes', 'mis_ordenes')

  if (c.caso.error) return <MensajeError mensaje={c.caso.error} alReintentar={c.caso.recargar} />
  const k = c.caso.datos
  if (!k) return <Cargando />
  const a = k.acciones
  const cancelacion = k.tipo === CASO_TIPO.CANCELACION
  const reclamo = k.tipo === CASO_TIPO.RECLAMO
  const conUnidades = !cancelacion && k.asunto !== ASUNTO_DEMORA && k.cantidad_afectada > 0

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="titular-pagina flex flex-wrap items-center gap-2 text-2xl leading-tight">{k.asunto ?? k.tipo} <Insignia>{k.estado}</Insignia></h1>
          <p className="mt-1 text-sm text-texto-suave">
            {k.codigo} · {k.tipo} · Orden {rutaOrdenes ? <Link className="font-medium text-acento-fuerte underline underline-offset-2" to={`${rutaOrdenes}/${k.orden.id}`}>{k.orden.codigo}</Link> : k.orden.codigo}
            {k.orden.cancelada && ' (cancelada)'} · <NombreEmpresa tipo="comprador" id={k.comprador_id}>{k.comprador}</NombreEmpresa> → <NombreEmpresa tipo="fabricante" id={k.fabricante_id}>{k.fabricante}</NombreEmpresa>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Boton variante="secundario" icono={ArrowLeft} onClick={alVolver}>Casos</Boton>
          {a.analizar && <Boton variante="secundario" icono={Search} onClick={() => setModal('analizar')}>Analizar</Boton>}
          {a.cerrar && !reclamo && <Boton variante="secundario" icono={XCircle} onClick={() => setModal('rechazar')}>Rechazar</Boton>}
          {a.cerrar && !reclamo && <Boton icono={CheckCircle2} onClick={() => setModal('resolver')}>Resolver</Boton>}
          {a.rechazar_cancelacion && <Boton variante="secundario" icono={XCircle} onClick={() => setModal('rechazar_cancelacion')}>Rechazar cancelación</Boton>}
          {a.aprobar_cancelacion && <Boton icono={CheckCircle2} onClick={() => setModal('aprobar_cancelacion')}>Aprobar cancelación</Boton>}
        </div>
      </div>

      <section className="entra flex flex-col gap-4 rounded-tarjeta border border-borde bg-superficie p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-4">
          <ImagenProducto src={k.imagen} nombre={k.producto} className="size-16 shrink-0 rounded-control" />
          <div className="min-w-0 flex-1 basis-40 text-sm"><NombreProducto id={k.producto_id} className="text-base font-semibold">{k.producto}</NombreProducto><div className="text-texto-suave">Orden de {k.cantidad.toLocaleString('es-PE')} unidades</div></div>
          {k.dias_habiles !== null && (
            <div className={`rounded-tarjeta px-4 py-2 text-center ${k.vencido || k.dias_habiles <= 1 ? 'bg-peligro-fondo text-peligro' : 'bg-aviso-fondo text-aviso'}`}>
              <b className="cifra block text-2xl">{k.vencido ? 'Vencido' : k.dias_habiles}</b><span className="text-xs">{k.vencido ? `desde el ${fecha(k.plazo)}` : `${k.dias_habiles === 1 ? 'día hábil' : 'días hábiles'} para responder`}</span>
            </div>
          )}
        </div>
        {conUnidades && (
          <div>
            <div className="mb-1 flex flex-wrap justify-between gap-2 text-sm"><span><b>{k.cantidad_afectada.toLocaleString('es-PE')}</b> de {k.cantidad.toLocaleString('es-PE')} unidades afectadas</span><span className="text-texto-suave">{(Math.round((k.cantidad_afectada / k.cantidad) * 1000) / 10).toLocaleString('es-PE')} % del pedido</span></div>
            <div className="flex h-3 overflow-hidden rounded-full bg-exito/25" aria-hidden><span className="crece bg-peligro" style={{ width: `${Math.min(100, Math.max(2, (k.cantidad_afectada / k.cantidad) * 100))}%` }} /></div>
          </div>
        )}
      </section>
      <HiloTurno miRol={miRol} turno={turnoDe(k)} nombres={{ comprador: k.comprador, fabricante: k.fabricante, jcb: 'Decide y respalda' }}
        cierre={k.estado === CASO.RECHAZADO ? 'JCB decidió que no procede.' : k.solucion ? `Resuelto: ${k.solucion.toLowerCase()}.` : 'JCB ya resolvió este caso.'} />
      {a.proponer && <Proponer k={k} alEnviar={c.proponer} />}
      {a.cerrar && reclamo && <Decidir k={k} puedePedir={a.pedir_solucion} alPedir={c.pedirSolucion} alCerrar={c.cerrar} />}

      <dl className="grid grid-cols-2 gap-3 rounded-tarjeta border border-borde bg-superficie p-4 text-sm md:grid-cols-4">
        <div><dt className="text-xs text-texto-suave">Prioridad</dt><dd><Insignia tono={TONO_PRIORIDAD[k.prioridad]}>{k.prioridad}</Insignia></dd></div>
        {k.solucion_preferida && <div><dt className="text-xs text-texto-suave">Prefiere</dt><dd className="font-semibold">{k.solucion_preferida}</dd></div>}
        {k.propuesta && <div><dt className="text-xs text-texto-suave">Propuso el fabricante</dt><dd className="font-semibold">{k.propuesta}</dd></div>}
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

      <Tarjeta titulo="Qué ha pasado">
        {!k.mensajes.length ? <p className="text-sm text-texto-suave">Aún no hay mensajes.</p> : (
          <ol className="flex flex-col gap-4">
            {k.mensajes.map((m) => {
              const Icono = ICONO_PARTE[m.parte] ?? ShieldCheck
              return (
                <li key={m.id} className={`rol-${m.parte} flex gap-3 text-sm`}>
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-(--rol-fondo) text-(--rol)"><Icono className="size-4" aria-hidden /></span>
                  <div className="min-w-0 flex-1">
                    <b>{m.parte === 'jcb' ? 'JCB' : k[m.parte]}</b> <span className="text-xs text-texto-suave">{m.autor ? `${m.autor} · ` : ''}{fechaHora(m.fecha)}</span>
                    <p className="whitespace-pre-line break-words">{m.texto}</p>
                    {m.adjunto && (
                      <button type="button" className="mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-control border border-borde px-2 py-1 text-xs hover:border-acento" onClick={() => c.abrirAdjunto(m)}>
                        <Paperclip className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{m.adjunto.nombre}</span>
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
        )}
        {a.responder && <FormularioMensaje alEnviar={c.responder} />}
      </Tarjeta>

      <ModalAnalizar abierto={modal === 'analizar'} areas={k.areas} actual={k.area} alCerrar={cerrar} alEnviar={c.analizar} />
      <ModalTexto abierto={modal === 'resolver'} titulo={`Resolver ${k.codigo}`} etiqueta="Respuesta para las partes" textoBoton="Marcar como resuelto"
        alEnviar={(t) => c.cerrar({ estado: CASO.RESUELTO, resolucion: t })} alCerrar={cerrar} />
      <ModalTexto abierto={modal === 'rechazar'} titulo={`Rechazar ${k.codigo}`} etiqueta="Motivo del rechazo" textoBoton="Rechazar"
        alEnviar={(t) => c.cerrar({ estado: CASO.RECHAZADO, resolucion: t })} alCerrar={cerrar} />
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

/** El fabricante responde con una propuesta concreta (D-58). */
function Proponer({ k, alEnviar }) {
  const [elegida, setElegida] = useState(null)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const u = k.cantidad_afectada
  const cuantas = u ? `las ${u.toLocaleString('es-PE')} unidades` : 'las unidades afectadas'
  const opciones = [
    ...(k.asunto === ASUNTO_DEMORA ? [{ valor: SOLUCION.NUEVA_FECHA, icono: Clock3, detalle: 'Te comprometes a otra fecha' }]
      : [{ valor: SOLUCION.REPONER, icono: RotateCcw, detalle: 'Las haces de nuevo' }, { valor: SOLUCION.DESCONTAR, icono: Handshake, detalle: u ? `${monto(u * k.valor_unidad)} menos en tu pago` : `${monto(k.valor_unidad)} menos por unidad` }]),
    { valor: SOLUCION.EXPLICAR, icono: MessageSquare, detalle: 'Si crees que no te corresponde' },
  ]
  const elegir = (v) => {
    setElegida(v)
    setTexto({ [SOLUCION.REPONER]: `Repondremos ${cuantas} sin costo.`, [SOLUCION.DESCONTAR]: `Aceptamos descontar el valor de ${cuantas}.` }[v] ?? '')
  }
  const enviar = async (e) => { e.preventDefault(); setEnviando(true); await alEnviar(elegida, texto.trim()); setEnviando(false) }
  return (
    <Tarjeta titulo="Tu propuesta">
      {k.solucion_preferida && <p className="mb-3 text-sm text-texto-suave">El comprador prefiere <b className="text-texto">{k.solucion_preferida.toLowerCase()}</b>.</p>}
      <Opciones opciones={opciones} valor={elegida} alElegir={elegir} />
      {elegida && (
        <form onSubmit={enviar} className="entra mt-3 flex flex-col gap-3">
          <Campo etiqueta={elegida === SOLUCION.NUEVA_FECHA ? 'Nueva fecha y motivo' : 'Mensaje para JCB'} como="textarea" rows={2} maxLength={2000} value={texto} onChange={(e) => setTexto(e.target.value)} ayuda="También lo lee el comprador. No incluyas datos de contacto." />
          <Boton type="submit" className="self-end" icono={Send} cargando={enviando} disabled={texto.trim().length < 5}>Enviar a JCB</Boton>
        </form>
      )}
    </Tarjeta>
  )
}

/** JCB pide una solución o cierra el reclamo con una. «Descontar su valor» propone el ajuste al fabricante, que aprueba otra persona. */
function Decidir({ k, puedePedir, alPedir, alCerrar }) {
  const [elegida, setElegida] = useState(null)
  const [texto, setTexto] = useState('')
  const [unidades, setUnidades] = useState(k.cantidad_afectada ?? '')
  const [enviando, setEnviando] = useState(null)
  const descuenta = elegida === SOLUCION.DESCONTAR
  const u = Number(unidades) || 0
  const opciones = [
    ...(k.asunto === ASUNTO_DEMORA ? [{ valor: SOLUCION.NUEVA_FECHA, icono: Clock3, detalle: 'El fabricante se compromete a otra fecha' }]
      : [{ valor: SOLUCION.REPONER, icono: RotateCcw, detalle: 'El fabricante las hace de nuevo' }, { valor: SOLUCION.DESCONTAR, icono: Handshake, detalle: u ? `${monto(u * k.valor_unidad)} menos al fabricante` : `${monto(k.valor_unidad)} menos por unidad` }]),
    { valor: SOLUCION.NO_PROCEDE, icono: ShieldCheck, detalle: 'Se explica por qué' },
  ]
  const elegir = (v) => {
    setElegida(v)
    setTexto({ [SOLUCION.REPONER]: `El fabricante repondrá ${k.cantidad_afectada ? `${k.cantidad_afectada.toLocaleString('es-PE')} unidades` : 'las unidades afectadas'}.` }[v] ?? '')
  }
  const pedir = async () => { setEnviando('pedir'); await alPedir(); setEnviando(null) }
  const cerrar = async (e) => {
    e.preventDefault()
    setEnviando('cerrar')
    const ok = await alCerrar({ estado: elegida === SOLUCION.NO_PROCEDE ? CASO.RECHAZADO : CASO.RESUELTO, solucion: elegida, resolucion: texto.trim(), cantidad_afectada: descuenta ? u : undefined })
    setEnviando(null)
    if (ok && elegida !== SOLUCION.NO_PROCEDE) celebrar()
  }
  return (
    <Tarjeta titulo="Decidir">
      <p className="mb-3 text-sm text-texto-suave">
        {k.propuesta ? <>El fabricante propone <b className="text-texto">{k.propuesta.toLowerCase()}</b>.</> : k.espera === 'fabricante' ? 'Esperas la propuesta del fabricante. Puedes decidir sin ella.' : 'Puedes pedir primero la versión del fabricante.'}
        {k.solucion_preferida && <> El comprador prefiere <b className="text-texto">{k.solucion_preferida.toLowerCase()}</b>.</>}
      </p>
      {puedePedir && <Boton variante={k.propuesta ? 'secundario' : 'acento'} className="mb-3" icono={Factory} cargando={enviando === 'pedir'} onClick={pedir}>{k.propuesta ? 'Pedir otra propuesta' : 'Pedir solución al fabricante'}</Boton>}
      <Opciones opciones={opciones} valor={elegida} alElegir={elegir} />
      {elegida && (
        <form onSubmit={cerrar} className="entra mt-3 flex flex-col gap-3">
          {descuenta && (
            <>
              <Campo className="max-w-52" etiqueta="Unidades que se descuentan" type="number" min="1" max={k.cantidad} required value={unidades} onChange={(e) => setUnidades(e.target.value)} />
              <p className="rounded-control bg-info-fondo p-3 text-sm text-info">Se propone un ajuste de {monto(u * k.valor_unidad)} al fabricante; otra persona lo aprueba en «Pagos y registro económico». Al comprador no se le devuelve nada en automático: escríbele abajo cómo se le compensa.</p>
            </>
          )}
          <Campo etiqueta="Qué les diremos a las partes" como="textarea" rows={2} maxLength={2000} value={texto} onChange={(e) => setTexto(e.target.value)}
            placeholder={elegida === SOLUCION.NO_PROCEDE ? 'Explica el motivo' : elegida === SOLUCION.NUEVA_FECHA ? 'Escribe la nueva fecha' : undefined} />
          <Boton type="submit" className="self-end" icono={ShieldCheck} cargando={enviando === 'cerrar'} disabled={texto.trim().length < 5}>Cerrar con esta solución</Boton>
        </form>
      )}
    </Tarjeta>
  )
}
