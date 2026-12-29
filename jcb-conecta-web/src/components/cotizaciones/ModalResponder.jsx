import { Tag } from 'lucide-react'
import { useState } from 'react'
import { faltan } from '../../utils/ayudaCotizacion'
import { escalaDe } from '../../utils/escalas'
import { fecha, monto } from '../../utils/formato'
import { enDias } from '../../utils/turnos'
import CifraViva from '../vida/CifraViva'
import { erroresCampos, mensajeError } from '../../utils/errores'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Modal from '../common/Modal'

/** Respuesta del fabricante: precios por escala de volumen, plazo, validez y condición de pago. */
export default function ModalResponder({ cotizacion: q, ficha, alCerrar, alResponder }) {
  const [escalas, setEscalas] = useState(q.escalas_sugeridas.map((e) => ({ desde: e.desde, precio: e.precio })))
  const [d, setD] = useState({ plazo_dias: 18, validez_dias: q.validez_por_defecto, condicion_pago: q.condiciones_pago[0], precio_incluye_impuesto: false })
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState(null)
  const [enviando, setEnviando] = useState(false)

  const cambiar = (i, k, v) => setEscalas(escalas.map((e, j) => (j === i ? { ...e, [k]: v } : e)))
  const enviar = async () => {
    setEnviando(true); setErrores({}); setMensaje(null)
    try { await alResponder(q.id, { escalas: escalas.map((e) => ({ desde: Number(e.desde), precio: Number(e.precio) })), ...d }); alCerrar() } catch (e) {
      setErrores(erroresCampos(e)); setMensaje(mensajeError(e))
    } finally { setEnviando(false) }
  }

  // Lo que verá el comprador para la cantidad que pidió, con los precios escritos.
  const orden = escalas.map((e) => ({ desde: Number(e.desde) || 0, precio: Number(e.precio) || 0 })).sort((a, b) => a.desde - b.desde)
  const suya = escalaDe(orden, q.cantidad)
  const catalogo = ficha && escalaDe(ficha.escalas, q.cantidad)
  const dif = suya && catalogo && !d.precio_incluye_impuesto ? Math.round((suya.precio / catalogo.precio - 1) * 100) : null
  const quedan = faltan(q.fecha_requerida)
  const tarde = quedan != null && Number(d.plazo_dias) > quedan
  const mover = (pct) => setEscalas(escalas.map((e) => ({ ...e, precio: (Number(e.precio) * (1 + pct / 100)).toFixed(2) })))

  return (
    <Modal abierto icono={Tag} ancho="max-w-2xl" titulo={`Responder cotización ${q.codigo}`} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton cargando={enviando} onClick={enviar}>Enviar cotización</Boton></>}>
      <p className="mb-1 text-sm"><b>{q.producto}</b> · {q.cantidad} uds solicitadas por {q.comprador.replace(/\.$/, '')}.</p>
      <p className="mb-3 text-sm text-texto-suave">{q.incoterm ? `${q.incoterm} · ` : ''}{q.fecha_requerida ? `Requerido para ${q.fecha_requerida} · ` : ''}{q.indicaciones || 'Sin indicaciones adicionales.'}</p>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 rounded-xl bg-primario p-4 text-primario-texto">
        <div><span className="text-xs text-lateral-texto">Tu venta con estos precios</span><div className="cifra text-2xl font-semibold"><CifraViva valor={suya ? monto(suya.precio * q.cantidad) : '—'} /></div></div>
        <p className="max-w-64 text-right text-sm text-lateral-texto">{suya ? `${q.cantidad.toLocaleString('es-PE')} u. a ${monto(suya.precio)}` : `Agrega una escala que incluya ${q.cantidad} unidades.`}{dif != null && dif !== 0 && <span className="block text-acento">{Math.abs(dif)} % {dif < 0 ? 'menos' : 'más'} que en tu catálogo</span>}</p>
      </div>
      <h3 className="mb-2 text-sm font-semibold">Precios por escala de volumen (US$ por unidad)</h3>
      <div className="flex flex-col gap-2">
        {escalas.map((e, i) => (
          <div key={i} className="grid grid-cols-2 gap-2">
            <Campo etiqueta={`Desde (u.)`} type="number" min="1" value={e.desde} onChange={(ev) => cambiar(i, 'desde', ev.target.value)} error={errores[`escalas.${i}.desde`]} />
            <Campo etiqueta="Precio" type="number" step="0.01" min="0" value={e.precio} onChange={(ev) => cambiar(i, 'precio', ev.target.value)} error={errores[`escalas.${i}.precio`]} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-sm"><span className="text-texto-suave">Ajustar todos:</span>{[-5, -2, 2, 5].map((x) => <button key={x} type="button" onClick={() => mover(x)} className="rounded-full border border-borde px-3 py-1 transition hover:border-acento hover:bg-acento/8">{x > 0 ? '+' : '−'}{Math.abs(x)} %</button>)}</div>
      <Campo className="mt-3" etiqueta="Los precios ingresados" error={errores.precio_incluye_impuesto}
        ayuda="El comprador siempre ve el precio sin impuesto; si incluyes el impuesto, JCB lo descuenta con la tasa configurada.">
        <select className="rounded-control border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" value={d.precio_incluye_impuesto ? '1' : '0'}
          onChange={(e) => setD({ ...d, precio_incluye_impuesto: e.target.value === '1' })}>
          <option value="0">No incluyen impuesto</option>
          <option value="1">Incluyen impuesto</option>
        </select>
      </Campo>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Campo etiqueta="Plazo de entrega (días)" type="number" min="1" value={d.plazo_dias} onChange={(e) => setD({ ...d, plazo_dias: e.target.value })} error={errores.plazo_dias} />
        <Campo etiqueta="Validez de la oferta (días)" type="number" min="1" value={d.validez_dias} onChange={(e) => setD({ ...d, validez_dias: e.target.value })} error={errores.validez_dias} />
        <Campo etiqueta="Condición de pago" error={errores.condicion_pago}>
          <select className="rounded-control border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" value={d.condicion_pago} onChange={(e) => setD({ ...d, condicion_pago: e.target.value })}>
            {q.condiciones_pago.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Campo>
      </div>
      {Number(d.plazo_dias) > 0 && <p className={`mt-3 text-sm ${tarde ? 'text-aviso' : 'text-texto-suave'}`}>{tarde ? `Con ese plazo no llegas al ${fecha(q.fecha_requerida)}, la fecha que pidió el comprador.` : `Si acepta hoy, tendrías que entregar cerca del ${fecha(enDias(Number(d.plazo_dias)))}.`}</p>}
      {mensaje && <p className="mt-3 text-sm text-peligro" role="alert">{mensaje}</p>}
    </Modal>
  )
}
