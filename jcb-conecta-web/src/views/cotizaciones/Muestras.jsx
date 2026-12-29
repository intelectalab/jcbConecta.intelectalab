import { CheckCircle2, ClipboardCheck, Clock, Eye, PackageCheck, Ruler, Scissors, Send, Sparkles, ThumbsDown, ThumbsUp, Truck } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from '@/navegacion'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Campo from '../../components/common/Campo'
import { Esqueleto } from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import { NombreEmpresa, NombreProducto } from '../../components/vida/Enlaces'
import ImagenProducto from '../../components/vida/ImagenProducto'
import Nota from '../../components/vida/Nota'
import Recorrido from '../../components/vida/Recorrido'
import { useAuth } from '../../context/AuthContext'
import useAbrir from '../../hooks/useAbrir'
import { useMuestras } from '../../hooks/useCotizaciones'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { celebrar } from '../../utils/celebrar'
import { COTIZACION, MUESTRA } from '../../utils/estados'

/* Tarjetas dinámicas por estado (la API envía todas las muestras visibles para el usuario; se filtran en el navegador). */
const TARJETAS = [MUESTRA.SOLICITADA, MUESTRA.ENVIADA, MUESTRA.RECIBIDA, MUESTRA.APROBADA].map((e) => ({ clave: e, prueba: (m) => m.estado === e }))
const DETALLE = {
  [MUESTRA.SOLICITADA]: { icono: Clock, detalle: 'Falta el envío del fabricante' },
  [MUESTRA.ENVIADA]: { icono: Truck, detalle: 'En camino al comprador' },
  [MUESTRA.RECIBIDA]: { icono: PackageCheck, detalle: 'Falta la aprobación del comprador' },
  [MUESTRA.APROBADA]: { icono: CheckCircle2, detalle: 'Listas para la compra' },
}
const ESTADO = { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (m) => m.estado }
const COMPRADOR = { clave: 'comprador', etiqueta: 'Comprador', todos: 'Todos los compradores', valor: (m) => m.comprador }
const FABRICANTE = { clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes', valor: (m) => m.fabricante }
const TEXTO = (m) => [m.codigo, m.producto, m.cotizacion, m.comprador, m.fabricante, m.guia]
const DESCRIPCION = { comprador: 'Toca la prenda antes de comprar cientos.', fabricante: 'Una muestra aprobada acerca la venta.', jcb: 'Seguimiento de las muestras previas a la compra.' }

const HECHOS = { [MUESTRA.SOLICITADA]: 1, [MUESTRA.ENVIADA]: 2, [MUESTRA.RECIBIDA]: 3, [MUESTRA.APROBADA]: 4, [MUESTRA.RECHAZADA]: 4 }
/** A quién se espera, para quien no tiene nada que hacer. */
const ESPERA = { [MUESTRA.SOLICITADA]: 'El fabricante la está preparando.', [MUESTRA.ENVIADA]: 'Va en camino al comprador.', [MUESTRA.RECIBIDA]: 'El comprador la está revisando.' }

export default function Muestras() {
  const r = useMuestras()
  const { usuario } = useAuth()
  const tipo = usuario.empresa?.tipo
  const [envio, setEnvio] = useState(null)
  const [revision, setRevision] = useState(null)
  const [senalada, setSenalada] = useState(null)
  useAbrir(setSenalada)
  // Cada parte filtra por la contraparte; JCB, por ambas.
  const filtros = useMemo(() => (tipo === 'comprador' ? [ESTADO, FABRICANTE] : tipo === 'fabricante' ? [ESTADO, COMPRADOR] : [ESTADO, COMPRADOR, FABRICANTE]), [tipo])
  const f = useFiltrosLista(r.datos?.muestras, { filtros, tarjetas: TARJETAS, texto: TEXTO })
  const lista = senalada ? [...f.filtrados].sort((x, y) => (y.id === senalada) - (x.id === senalada)) : f.filtrados

  return (
    <div>
      <EncabezadoPagina titulo="Muestras" descripcion={DESCRIPCION[tipo ?? 'jcb']} acciones={<BotonActualizar alActualizar={r.recargar} cargando={r.cargando} />} />
      {r.error ? <MensajeError mensaje={r.error} alReintentar={r.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {TARJETAS.map(({ clave }) => (
              <TarjetaIndicador key={clave} etiqueta={`${clave}s`} icono={DETALLE[clave].icono} detalle={DETALLE[clave].detalle}
                valor={r.datos ? f.conteos[clave] : '—'} activa={f.tarjeta === clave} alSeleccionar={() => f.elegirTarjeta(clave)} />
            ))}
          </div>
          <BarraFiltros f={f} placeholder="Buscar muestra, producto, cotización o guía" />
          {!r.datos ? <Esqueleto /> : !lista.length ? <EstadoVacio mensaje={f.activos ? 'Ninguna muestra coincide con los filtros.' : 'Aún no hay muestras.'} detalle={f.activos ? undefined : 'Se piden al solicitar una cotización.'} /> : (
            <ul className="grid gap-3 xl:grid-cols-2">
              {lista.map((m, i) => (
                <li key={m.id} className="entra min-w-0" style={{ '--i': i }}>
                  <TarjetaMuestra m={m} tipo={tipo} senalada={m.id === senalada} alEnviar={() => setEnvio(m)} alRecibir={() => r.accion(m.id, 'recibir')} alRevisar={() => setRevision(m)} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {envio && <ModalEnviar m={envio} alCerrar={() => setEnvio(null)} alEnviar={(guia) => r.accion(envio.id, 'enviar', { guia })} />}
      {revision && <ModalRevisar m={revision} alCerrar={() => setRevision(null)} alDecidir={(accion, nota) => r.accion(revision.id, accion, { nota })} />}
    </div>
  )
}

function TarjetaMuestra({ m, tipo, senalada, alEnviar, alRecibir, alRevisar }) {
  const navegar = useNavigate()
  const [ocupado, setOcupado] = useState(false)
  const accion = tipo === 'fabricante' && m.estado === MUESTRA.SOLICITADA ? <Boton icono={Send} onClick={alEnviar}>Enviar la muestra</Boton>
    : tipo === 'comprador' && m.estado === MUESTRA.ENVIADA ? <Boton icono={PackageCheck} cargando={ocupado} onClick={async () => { setOcupado(true); await alRecibir(); setOcupado(false) }}>Ya la tengo</Boton>
      : tipo === 'comprador' && m.estado === MUESTRA.RECIBIDA ? <Boton variante="acento" icono={ClipboardCheck} onClick={alRevisar}>Revisar y decidir</Boton> : null
  return (
    <article className={`flex h-full flex-col gap-4 rounded-tarjeta border bg-superficie p-4 sm:p-5 ${senalada ? 'border-acento ring-1 ring-acento' : 'border-borde'}`}>
      <div className="flex items-center gap-4">
        <ImagenProducto src={m.imagen} nombre={m.producto} className="size-20 shrink-0 rounded-control sm:size-24" />
        <div className="min-w-0 flex-1 text-sm">
          <NombreProducto id={m.producto_id} className="text-base font-semibold">{m.producto}</NombreProducto>
          <div className="text-texto-suave">{m.codigo} · {m.cotizacion} · para {m.cantidad.toLocaleString('es-PE')} unidades</div>
          <div className="text-texto-suave">
            {tipo !== 'comprador' && <NombreEmpresa tipo="comprador" id={m.comprador_id}>{m.comprador}</NombreEmpresa>}
            {!tipo && ' → '}
            {tipo !== 'fabricante' && <NombreEmpresa tipo="fabricante" id={m.fabricante_id}>{m.fabricante}</NombreEmpresa>}
          </div>
        </div>
      </div>
      <Recorrido etiqueta={`Avance de ${m.codigo}`} hechos={HECHOS[m.estado]} pasos={[
        { nombre: 'Pedida', fecha: m.fechas.Solicitada }, { nombre: 'Enviada', fecha: m.fechas.Enviada }, { nombre: 'Recibida', fecha: m.fechas.Recibida },
        { nombre: m.estado === MUESTRA.RECHAZADA ? 'No aprobada' : 'Aprobada', fecha: m.fechas.Resuelta }]} />
      {m.guia && [MUESTRA.ENVIADA, MUESTRA.RECIBIDA].includes(m.estado) && <p className="flex items-center gap-2 text-sm"><Truck className="size-4 shrink-0 text-acento-fuerte" aria-hidden /><span>Seguimiento: <b>{m.guia}</b></span></p>}
      {m.estado === MUESTRA.APROBADA && (
        <Nota tono="exito" icono={ThumbsUp}>{tipo === 'comprador' ? 'La aprobaste.' : 'El comprador la aprobó.'}{m.nota && ` ${m.nota}`}
          {tipo === 'comprador' && m.cotizacion_estado === COTIZACION.RESPONDIDA && <> La oferta sigue vigente. <button type="button" className="nombre-vivo font-semibold" onClick={() => navegar(`/mis-cotizaciones?abrir=${m.cotizacion_id}`)}>Decidir {m.cotizacion}</button></>}
        </Nota>
      )}
      {m.estado === MUESTRA.RECHAZADA && <Nota tono="peligro" icono={ThumbsDown}>{m.nota ?? (tipo === 'comprador' ? 'No la aprobaste.' : 'El comprador no la aprobó.')}</Nota>}
      {accion ? <div className="mt-auto">{accion}</div> : ESPERA[m.estado] && <p className="mt-auto flex items-center gap-2 text-sm text-texto-suave"><Clock className="size-4 shrink-0" aria-hidden />{ESPERA[m.estado]}</p>}
    </article>
  )
}

function ModalEnviar({ m, alCerrar, alEnviar }) {
  const [guia, setGuia] = useState('')
  const [enviando, setEnviando] = useState(false)
  const enviar = async (e) => { e.preventDefault(); setEnviando(true); const ok = await alEnviar(guia.trim()); setEnviando(false); if (ok) alCerrar() }
  return (
    <Modal abierto icono={Send} titulo={`Enviar muestra ${m.codigo}`} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-muestra" cargando={enviando} disabled={!guia.trim()}>Avisar al comprador</Boton></>}>
      <form id="form-muestra" onSubmit={enviar}>
        <Campo etiqueta="Courier y guía de seguimiento" placeholder="Ej.: Olva · 4471288" maxLength={120} value={guia} onChange={(e) => setGuia(e.target.value)} ayuda="El comprador lo usará para seguir el envío." />
      </form>
    </Modal>
  )
}

const REVISA = [['Tela', Scissors], ['Costuras', Sparkles], ['Medidas', Ruler], ['Color', Eye]]
const juntar = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`)

/** El comprador revisa cuatro puntos. Con uno por mejorar la muestra no se aprueba y el fabricante lee cuál (D-57). */
function ModalRevisar({ m, alCerrar, alDecidir }) {
  const [bien, setBien] = useState({})
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const mal = REVISA.filter(([k]) => bien[k] === false).map(([k]) => k.toLowerCase())
  const todo = REVISA.every(([k]) => k in bien)
  const decidir = async () => {
    setEnviando(true)
    const nota = mal.length ? `Mejorar ${juntar(mal)}${texto.trim() ? `: ${texto.trim()}` : '.'}` : undefined
    const ok = await alDecidir(mal.length ? 'rechazar' : 'aprobar', nota)
    setEnviando(false)
    if (!ok) return
    if (!mal.length) celebrar()
    alCerrar()
  }
  return (
    <Modal abierto icono={ClipboardCheck} titulo={`¿Cómo está ${m.producto}?`} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton>{mal.length ? <Boton variante="peligro" cargando={enviando} disabled={!todo} onClick={decidir}>No aprobar y explicar</Boton>
        : <Boton variante="acento" icono={ThumbsUp} cargando={enviando} disabled={!todo} onClick={decidir}>Aprobar la muestra</Boton>}</>}>
      <p className="mb-3 text-sm text-texto-suave">Marca los cuatro puntos. Si alguno está por mejorar, el fabricante lo leerá.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {REVISA.map(([k, Icono]) => (
          <div key={k} role="group" aria-label={k} className="flex items-center gap-2 rounded-tarjeta border border-borde p-3">
            <Icono className="size-5 shrink-0 text-acento-fuerte" aria-hidden /><b className="flex-1 text-sm">{k}</b>
            {[[true, ThumbsUp, 'bg-exito', 'bien'], [false, ThumbsDown, 'bg-peligro', 'por mejorar']].map(([v, Pulgar, color, nombre]) => (
              <button key={nombre} type="button" aria-label={`${k}: ${nombre}`} aria-pressed={bien[k] === v} onClick={() => setBien((x) => ({ ...x, [k]: v }))}
                className={`grid size-11 place-items-center rounded-full transition active:scale-90 ${bien[k] === v ? `${color} text-white` : 'bg-superficie-alt hover:bg-borde'}`}><Pulgar className="size-5" aria-hidden /></button>
            ))}
          </div>
        ))}
      </div>
      {mal.length > 0 && <Campo className="entra mt-4" etiqueta={`Qué mejorar en ${juntar(mal)}`} como="textarea" rows={2} maxLength={400} value={texto} onChange={(e) => setTexto(e.target.value)} ayuda="Lo leerá el fabricante. No incluyas datos de contacto." />}
    </Modal>
  )
}
