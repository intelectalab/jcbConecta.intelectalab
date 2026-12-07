import { MessageSquare, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useMenu } from '../../context/MenuContext'
import useAbrirChat from '../../hooks/useAbrirChat'
import { erroresCampos, mensajeError } from '../../utils/errores'
import { fecha, monto } from '../../utils/formato'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Insignia from '../common/Insignia'
import Modal from '../common/Modal'
import ModalAceptar from './ModalAceptar'
import ModalResponder from './ModalResponder'
import { CONTRAOFERTA, COTIZACION } from '../../utils/estados'
import Par from '../common/Par'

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

function Negociacion({ q, esComprador, esFabricante, cot }) {
  const [precio, setPrecio] = useState(q.precio_sugerido_contraoferta != null ? Number(q.precio_sugerido_contraoferta).toFixed(2) : '')
  const [comentario, setComentario] = useState('')
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState(null)
  const c = q.contraoferta

  const enviar = async () => {
    setErrores({}); setMensaje(null)
    try { await cot.contraofertar(q.id, Number(precio), comentario || null) } catch (e) { setErrores(erroresCampos(e)); setMensaje(mensajeError(e)) }
  }

  if (c) {
    return (
      <div className="rounded-control border border-borde p-3 text-sm">
        <p>{esComprador ? 'Contraoferta enviada' : 'El comprador propone'}: <b>{monto(c.precio)}</b> por unidad · <Insignia>{c.estado}</Insignia></p>
        {c.comentario && <p className="text-texto-suave">«{c.comentario}»</p>}
        {esFabricante && c.estado === CONTRAOFERTA.PENDIENTE && (
          <div className="mt-2 flex gap-2"><Boton tamano="sm" onClick={() => cot.resolverContraoferta(q.id, true)}>Aceptar</Boton><Boton variante="secundario" tamano="sm" onClick={() => cot.resolverContraoferta(q.id, false)}>Mantener mi precio</Boton></div>
        )}
      </div>
    )
  }
  if (!esComprador || q.estado !== COTIZACION.RESPONDIDA) return null
  return (
    <div className="grid gap-2 rounded-control border border-borde p-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
      <Campo etiqueta="Tu precio propuesto (US$/u., sin impuesto)" type="number" step="0.01" min="0" value={precio} onChange={(e) => setPrecio(e.target.value)} error={errores.precio} />
      <Campo etiqueta="Comentario" placeholder="Ej.: recompra mensual" value={comentario} onChange={(e) => setComentario(e.target.value)} error={errores.comentario} />
      <Boton variante="secundario" onClick={enviar}>Enviar contraoferta</Boton>
      {mensaje && !Object.keys(errores).length && <p className="text-sm text-peligro sm:col-span-3">{mensaje}</p>}
    </div>
  )
}

/** Detalle de una cotización para el comprador, el fabricante o JCB (solo lectura). */
export default function DetalleCotizacion({ cot }) {
  const q = cot.detalle
  const { usuario } = useAuth()
  const abrirChat = useAbrirChat()
  const [aceptando, setAceptando] = useState(false)
  const [respondiendo, setRespondiendo] = useState(false)
  const navegar = useNavigate()
  const menu = useMenu()
  // La orden se abre en el módulo que tenga el rol: Órdenes (JCB) o Mis órdenes (comprador y fabricante).
  const rutaOrdenes = menu.secciones.flatMap((s) => s.items).find((i) => i.clave === 'ordenes' || i.clave === 'mis_ordenes')?.ruta
  if (!q) return null
  const esComprador = usuario.empresa?.tipo === 'comprador'
  const esFabricante = usuario.empresa?.tipo === 'fabricante'
  const vigente = q.escalas.reduce((v, e) => (q.cantidad >= e.desde ? e : v), q.escalas[0])

  const pie = (
    <>
      {(esComprador || esFabricante) && <Boton variante="secundario" icono={MessageSquare} onClick={() => abrirChat({ cotizacion_id: q.id })}>Chat</Boton>}
      {q.orden_id && rutaOrdenes && <Boton variante="secundario" icono={ShieldCheck} onClick={() => navegar(`${rutaOrdenes}/${q.orden_id}`)}>Ver orden</Boton>}
      {esComprador && q.estado === COTIZACION.RESPONDIDA && <>
        <Boton variante="secundario" onClick={() => cot.rechazar(q.id)}>Rechazar</Boton>
        <Boton disabled={Boolean(q.motivo_no_aceptable)} title={q.motivo_no_aceptable ?? undefined} onClick={() => setAceptando(true)}>Aceptar</Boton>
      </>}
      {esFabricante && q.estado === COTIZACION.SOLICITADA && <Boton onClick={() => setRespondiendo(true)}>Cotizar</Boton>}
    </>
  )

  return (
    <Modal abierto titulo={`Cotización ${q.codigo}`} alCerrar={cot.cerrar} ancho="max-w-3xl" pie={pie}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2"><Insignia>{q.estado}</Insignia>{q.orden && <Insignia tono="exito">Orden {q.orden}</Insignia>}
          {q.muestra && <Insignia tono="neutro">Muestra {q.muestra.codigo}: {q.muestra.estado}</Insignia>}</div>
        <p className="text-sm"><b>{q.producto}</b> · <Par desde={q.comprador} hasta={q.fabricante} /> · {fecha(q.fecha)}</p>
        <div className="grid grid-cols-3 gap-2 rounded-control bg-superficie-alt p-3 text-sm">
          <div><div className="text-xs text-texto-suave">Precio unitario (sin impuesto)</div><b>{monto(q.precio)}</b></div>
          <div><div className="text-xs text-texto-suave">Total ({q.cantidad} u.)</div><b>{monto(q.total)}</b></div>
          <div><div className="text-xs text-texto-suave">Plazo</div><b>{q.plazo_dias ? `${q.plazo_dias} días` : '—'}</b></div>
        </div>
        <p className="text-sm"><span className="text-texto-suave">Indicaciones:</span> {q.indicaciones || 'Sin indicaciones adicionales.'}</p>
        {(q.incoterm || q.fecha_requerida) && <p className="text-sm text-texto-suave">{q.incoterm}{q.fecha_requerida ? ` · requerido para ${fecha(q.fecha_requerida)}` : ''}</p>}
        {q.especificaciones && <p className="text-sm"><span className="text-texto-suave">Especificaciones:</span> {q.especificaciones}</p>}
        {q.variantes.length > 0 && <section><h3 className="mb-1 text-sm font-semibold">Variantes solicitadas</h3><Matriz variantes={q.variantes} /></section>}
        {q.escalas.length > 0 && (
          <section>
            <h3 className="mb-1 text-sm font-semibold">Escalas de precio</h3>
            <table className="text-sm"><thead><tr><th className="py-1 pr-6 text-left font-medium">Cantidad</th><th className="py-1 pr-6 text-left font-medium">Precio unitario</th></tr></thead>
              <tbody>{q.escalas.map((e) => <tr key={e.desde} className={`border-t border-borde ${e === vigente ? 'font-semibold' : ''}`}><td className="py-1 pr-6">Desde {e.desde} u.</td><td className="py-1">{monto(e.precio)}{e === vigente ? ' (vigente)' : ''}</td></tr>)}</tbody>
            </table>
            <p className="mt-1 text-xs text-texto-suave">Validez {q.validez_dias} días (hasta {fecha(q.vence_el)}) · {q.condicion_pago}</p>
          </section>
        )}
        {q.motivo_no_aceptable && q.estado === COTIZACION.RESPONDIDA && <p className="text-sm text-aviso">{q.motivo_no_aceptable}</p>}
        <Negociacion q={q} esComprador={esComprador} esFabricante={esFabricante} cot={cot} />
      </div>
      {aceptando && <ModalAceptar cotizacion={q} alCerrar={() => setAceptando(false)} alAceptar={async (id, m) => { if (await cot.aceptar(id, m)) setAceptando(false) }} />}
      {respondiendo && <ModalResponder cotizacion={q} alCerrar={() => setRespondiendo(false)} alResponder={cot.responder} />}
    </Modal>
  )
}
