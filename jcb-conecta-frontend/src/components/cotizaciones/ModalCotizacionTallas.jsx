import { useState } from 'react'
import { erroresCampos, mensajeError } from '../../utils/errores'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Modal from '../common/Modal'

const TALLAS_BASE = ['XS', 'S', 'M', 'L', 'XL', 'XXL']

/** Solicitud de cotización detallada: cantidades por color y talla, entrega, fecha requerida, muestra y especificaciones. */
export default function ModalCotizacionTallas({ ficha, incoterms, alCerrar, alEnviar, alCarrito }) {
  const colores = ficha.variantes?.colores?.length ? ficha.variantes.colores : ['Negro', 'Blanco', 'Azul']
  const tallas = ficha.variantes?.tallas?.length ? ficha.variantes.tallas : TALLAS_BASE
  const [grilla, setGrilla] = useState({})
  const [d, setD] = useState({ incoterm: incoterms[0], fecha_requerida: '', solicita_muestra: false, especificaciones: '' })
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState(null)
  const [enviando, setEnviando] = useState(false)

  const valor = (c, t) => Number(grilla[`${c}|${t}`] ?? 0) || 0
  const totalFila = (c) => tallas.reduce((s, t) => s + valor(c, t), 0)
  const total = colores.reduce((s, c) => s + totalFila(c), 0)

  const cumpleMinimo = () => {
    if (total >= ficha.pedido_minimo) return true
    setMensaje(`El pedido mínimo es ${ficha.pedido_minimo} unidades (tienes ${total}).`)
    return false
  }
  const armarVariantes = () => colores.flatMap((c) => tallas.map((t) => ({ color: c, talla: t, cantidad: valor(c, t) }))).filter((v) => v.cantidad > 0)

  // En el carrito, el Incoterm y la fecha se eligen una sola vez al enviarlo; las especificaciones quedan como indicaciones del producto.
  const guardar = async () => {
    if (!cumpleMinimo()) return
    setEnviando(true); setErrores({}); setMensaje(null)
    const r = await alCarrito({ producto_id: ficha.id, variantes: armarVariantes(), solicita_muestra: d.solicita_muestra, indicaciones: d.especificaciones || null })
    setEnviando(false)
    if (r.ok) alCerrar()
    else { setErrores({ ...r.errores, especificaciones: r.errores.indicaciones }); setMensaje(r.mensaje) }
  }

  const enviar = async () => {
    if (!cumpleMinimo()) return
    setEnviando(true); setErrores({}); setMensaje(null)
    const variantes = armarVariantes()
    try {
      await alEnviar({ producto_id: ficha.id, variantes, ...d, fecha_requerida: d.fecha_requerida || null, especificaciones: d.especificaciones || null })
      alCerrar()
    } catch (e) { setErrores(erroresCampos(e)); setMensaje(mensajeError(e)) } finally { setEnviando(false) }
  }

  return (
    <Modal abierto titulo="Solicitud de cotización detallada" alCerrar={alCerrar} ancho="max-w-3xl"
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton>{alCarrito && <Boton variante="secundario" disabled={enviando} onClick={guardar}>Agregar al carrito</Boton>}<Boton cargando={enviando} onClick={enviar}>Enviar solicitud</Boton></>}>
      <p className="mb-3 text-sm text-texto-suave">{ficha.nombre} · {ficha.fabricante.razon_social} · pedido mínimo {ficha.pedido_minimo} u.</p>
      <h3 className="mb-2 text-sm font-semibold">Cantidades por color y talla</h3>
      <div className="overflow-x-auto">
        <table className="text-sm">
          <thead><tr><th className="px-2 py-1 text-left font-medium">Color</th>{tallas.map((t) => <th key={t} className="px-2 py-1 font-medium">{t}</th>)}<th className="px-2 py-1 font-medium">Total</th></tr></thead>
          <tbody>
            {colores.map((c) => (
              <tr key={c}>
                <td className="px-2 py-1">{c}</td>
                {tallas.map((t) => (
                  <td key={t} className="px-1 py-1">
                    <input type="number" min="0" aria-label={`Cantidad ${c} ${t}`} className="w-20 rounded-control border border-borde px-2 py-1"
                      value={grilla[`${c}|${t}`] ?? ''} onChange={(e) => setGrilla({ ...grilla, [`${c}|${t}`]: e.target.value })} />
                  </td>
                ))}
                <td className="px-2 py-1 text-center font-medium">{totalFila(c)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1 text-sm"><b>{total}</b> unidades · Pedido mínimo {ficha.pedido_minimo} unidades en total</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Incoterm / entrega" error={errores.incoterm}>
          <select className="rounded-control border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" value={d.incoterm} onChange={(e) => setD({ ...d, incoterm: e.target.value })}>
            {incoterms.map((i) => <option key={i}>{i}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Fecha requerida" type="date" value={d.fecha_requerida} onChange={(e) => setD({ ...d, fecha_requerida: e.target.value })} error={errores.fecha_requerida} />
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={d.solicita_muestra} onChange={(e) => setD({ ...d, solicita_muestra: e.target.checked })} />Solicitar muestra</label>
        <Campo className="sm:col-span-2" como="textarea" rows={3} etiqueta="Especificaciones" placeholder="Ej.: etiqueta con marca propia, empaque individual, lavado…"
          value={d.especificaciones} onChange={(e) => setD({ ...d, especificaciones: e.target.value })} error={errores.especificaciones} />
      </div>
      {mensaje && <p className="mt-3 text-sm text-peligro" role="alert">{mensaje}</p>}
    </Modal>
  )
}
