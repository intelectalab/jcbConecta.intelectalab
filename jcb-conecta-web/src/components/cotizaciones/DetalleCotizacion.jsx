import { Ban, FileDown, FileText, MessageSquare, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from '@/navegacion'
import { useAuth } from '../../context/AuthContext'
import useAbrirChat from '../../hooks/useAbrirChat'
import { useRutaModulo } from '../../hooks/useRutas'
import { fecha, monto } from '../../utils/formato'
import Boton from '../common/Boton'
import Insignia from '../common/Insignia'
import Modal from '../common/Modal'
import { NombreEmpresa, NombreOrden, NombreProducto } from '../vida/Enlaces'
import HiloTurno from '../vida/HiloTurno'
import { rolDe, turnoCotizacion } from '../../utils/turnos'
import ModalAceptar from './ModalAceptar'
import ModalAnular from './ModalAnular'
import ModalResponder from './ModalResponder'
import AyudaCotizacion from './AyudaCotizacion'
import Negociacion from './Negociacion'
import useFicha from '../../hooks/useFicha'
import { useVida } from '../../context/VidaContext'
import { COTIZACION } from '../../utils/estados'

/** Recuadro de una de las partes o de un grupo de datos, como en una cotización impresa. */
function Bloque({ titulo, children }) {
  return (
    <div className="rounded-control border border-borde">
      <div className="border-b border-borde bg-primario/5 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-primario">{titulo}</div>
      <div className="px-3 py-2 text-sm">{children}</div>
    </div>
  )
}

function Dato({ etiqueta, children }) {
  return <div><dt className="text-xs text-texto-suave">{etiqueta}</dt><dd className="font-medium">{children || '—'}</dd></div>
}

function Matriz({ variantes }) {
  const colores = [...new Set(variantes.map((v) => v.color))]
  const tallas = [...new Set(variantes.map((v) => v.talla))]
  const cant = (c, t) => variantes.find((v) => v.color === c && v.talla === t)?.cantidad
  return (
    <table className="text-sm">
      <thead><tr><th className="px-2 py-1 text-left font-medium">Color</th>{tallas.map((t) => <th key={t} className="px-2 py-1 font-medium">{t}</th>)}</tr></thead>
      <tbody>{colores.map((c) => <tr key={c} className="border-t border-borde"><td className="px-2 py-1">{c}</td>{tallas.map((t) => <td key={t} className="px-2 py-1 text-center">{cant(c, t) ?? '—'}</td>)}</tr>)}</tbody>
    </table>
  )
}

/**
 * Detalle de una cotización para el comprador, el fabricante o JCB. E45: con el formato de una cotización formal
 * (encabezado, partes, detalle con importe, condiciones y escalas) y la opción de descargarla en PDF.
 */
export default function DetalleCotizacion({ cot }) {
  const q = cot.detalle
  const { usuario } = useAuth()
  const abrirChat = useAbrirChat()
  const [aceptando, setAceptando] = useState(false)
  const [respondiendo, setRespondiendo] = useState(false)
  const [anulando, setAnulando] = useState(false)
  const navegar = useNavigate()
  // La orden se abre en el módulo que tenga el rol: Órdenes (JCB) o Mis órdenes (comprador y fabricante).
  const rutaOrdenes = useRutaModulo('ordenes', 'mis_ordenes')
  const rol = rolDe(usuario)
  const turno = q ? turnoCotizacion(q) : null
  // La ficha del producto permite comparar la oferta con el catálogo. Solo se pide mientras se está decidiendo.
  const vida = useVida()
  const { ficha } = useFicha(turno && vida?.puedeProducto ? q.producto_id : null, rol === 'jcb', { origen: 'cotizacion', enSilencio: true })
  if (!q) return null
  const esComprador = usuario.empresa?.tipo === 'comprador'
  const esFabricante = usuario.empresa?.tipo === 'fabricante'
  const vigente = q.escalas.reduce((v, e) => (q.cantidad >= e.desde ? e : v), q.escalas[0])

  const pie = (
    <>
      {q.puede_anular && <Boton variante="peligro" icono={Ban} className="mr-auto" onClick={() => setAnulando(true)}>Anular</Boton>}
      {q.precio != null && <Boton variante="secundario" icono={FileDown} onClick={() => cot.pdf(q)}>Descargar PDF</Boton>}
      {(esComprador || esFabricante) && <Boton variante="secundario" icono={MessageSquare} onClick={() => abrirChat({ cotizacion_id: q.id })}>Chat</Boton>}
      {q.orden_id && rutaOrdenes && <Boton variante="secundario" icono={ShieldCheck} onClick={() => navegar(`${rutaOrdenes}/${q.orden_id}`)}>Ver orden</Boton>}
      {esComprador && q.estado === COTIZACION.RESPONDIDA && <>
        <Boton variante="secundario" onClick={() => cot.rechazar(q.id)}>Rechazar</Boton>
        <Boton disabled={Boolean(q.motivo_no_aceptable)} title={q.motivo_no_aceptable ?? undefined} onClick={() => setAceptando(true)}>Aceptar oferta</Boton>
      </>}
      {esFabricante && q.estado === COTIZACION.SOLICITADA && <Boton onClick={() => setRespondiendo(true)}>Poner mi precio</Boton>}
    </>
  )

  return (
    <Modal abierto titulo={`Cotización ${q.codigo}`} alCerrar={cot.cerrar} icono={FileText} ancho="max-w-3xl" pie={pie}>
      <div className="flex flex-col gap-5">
        <HiloTurno turno={turno} miRol={rol} nombres={{ comprador: q.comprador, fabricante: q.fabricante, jcb: 'Verifica y respalda' }}
          cierre={q.orden ? `Acuerdo cerrado: ya es la orden ${q.orden}.` : `Cotización ${q.estado.toLowerCase()}.`} />
        <AyudaCotizacion q={q} ficha={ficha} rol={rol} />
        <Negociacion key={q.id} q={q} esComprador={esComprador} esFabricante={esFabricante} cot={cot} />

        {/* Encabezado del documento */}
        <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-primario pb-3">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-acento-fuerte">Cotización</div>
            <div className="text-2xl font-bold text-primario">{q.codigo}</div>
            <div className="text-xs text-texto-suave">Solicitada el {fecha(q.fecha)}{q.vence_el ? ` · válida hasta el ${fecha(q.vence_el)}` : ''}</div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Insignia>{q.estado}</Insignia>
            {q.orden && <Insignia tono="exito">Orden <NombreOrden id={q.orden_id} className="ml-1">{q.orden}</NombreOrden></Insignia>}
            {q.muestra && <Insignia tono="neutro">Muestra {q.muestra.codigo}: {q.muestra.estado}</Insignia>}
          </div>
        </div>

        {q.motivo_anulacion && <p className="rounded-control bg-peligro-fondo px-3 py-2 text-sm text-peligro"><b>Anulada por JCB.</b> {q.motivo_anulacion}</p>}

        <div className="grid gap-3 sm:grid-cols-2">
          <Bloque titulo="Comprador"><NombreEmpresa tipo="comprador" id={q.comprador_id} className="font-bold">{q.comprador}</NombreEmpresa><div className="text-texto-suave">{q.ciudad}</div></Bloque>
          <Bloque titulo="Fabricante"><NombreEmpresa tipo="fabricante" id={q.fabricante_id} className="font-bold">{q.fabricante}</NombreEmpresa><div className="text-texto-suave">Contacto a través de JCB CONECTA</div></Bloque>
        </div>

        {/* Detalle con importe */}
        <div className="overflow-x-auto rounded-control border border-borde">
          <table className="w-full text-sm">
            <thead className="bg-primario text-left text-xs text-primario-texto">
              <tr><th className="px-3 py-2 font-medium">Producto</th><th className="px-3 py-2 text-right font-medium">Cantidad</th>
                <th className="px-3 py-2 text-right font-medium">Precio unitario</th><th className="px-3 py-2 text-right font-medium">Importe</th></tr>
            </thead>
            <tbody>
              <tr><td className="px-3 py-2"><NombreProducto id={q.producto_id}>{q.producto}</NombreProducto></td><td className="px-3 py-2 text-right">{q.cantidad.toLocaleString('es-PE')} u.</td>
                <td className="px-3 py-2 text-right">{monto(q.precio)}</td><td className="px-3 py-2 text-right">{monto(q.total)}</td></tr>
              <tr className="border-t border-borde bg-primario/5 font-semibold"><td className="px-3 py-2" colSpan={3}>Total (sin impuestos)</td><td className="px-3 py-2 text-right text-primario">{monto(q.total)}</td></tr>
            </tbody>
          </table>
        </div>

        <Bloque titulo="Condiciones">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
            <Dato etiqueta="Plazo de producción">{q.plazo_dias ? `${q.plazo_dias} días` : null}</Dato>
            <Dato etiqueta="Validez">{q.validez_dias ? `${q.validez_dias} días` : null}</Dato>
            <Dato etiqueta="Condición de pago">{q.condicion_pago}</Dato>
            <Dato etiqueta="Incoterm">{q.incoterm}</Dato>
            <Dato etiqueta="Fecha requerida">{q.fecha_requerida ? fecha(q.fecha_requerida) : null}</Dato>
            <Dato etiqueta="Pedido mínimo">{q.pedido_minimo ? `${q.pedido_minimo} u.` : null}</Dato>
          </dl>
        </Bloque>

        {q.escalas.length > 0 && (
          <Bloque titulo="Escalas de precio">
            <table className="w-full text-sm"><thead><tr className="text-left text-xs text-texto-suave"><th className="py-1 font-medium">Cantidad</th><th className="py-1 text-right font-medium">Precio unitario</th></tr></thead>
              <tbody>{q.escalas.map((e) => <tr key={e.desde} className={`border-t border-borde ${e === vigente ? 'font-semibold text-primario' : ''}`}><td className="py-1">Desde {e.desde} u.{e === vigente ? ' · vigente para esta cantidad' : ''}</td><td className="py-1 text-right">{monto(e.precio)}</td></tr>)}</tbody>
            </table>
          </Bloque>
        )}

        {q.variantes.length > 0 && <Bloque titulo="Tallas y colores solicitados"><Matriz variantes={q.variantes} /></Bloque>}

        <Bloque titulo="Indicaciones del comprador">
          <p>{q.indicaciones || 'Sin indicaciones adicionales.'}</p>
          {q.especificaciones && <p className="mt-1"><span className="text-texto-suave">Especificaciones:</span> {q.especificaciones}</p>}
        </Bloque>

        {q.motivo_no_aceptable && q.estado === COTIZACION.RESPONDIDA && <p className="text-sm text-aviso">{q.motivo_no_aceptable}</p>}
      </div>
      {aceptando && <ModalAceptar cotizacion={q} alCerrar={() => setAceptando(false)} alAceptar={async (id, m) => { if (await cot.aceptar(id, m)) setAceptando(false) }} />}
      {respondiendo && <ModalResponder cotizacion={q} ficha={ficha} alCerrar={() => setRespondiendo(false)} alResponder={cot.responder} />}
      {anulando && <ModalAnular cotizacion={q} alCerrar={() => setAnulando(false)} alAnular={cot.anular} />}
    </Modal>
  )
}
