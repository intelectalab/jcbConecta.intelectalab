import { Grid3x3, MessageSquare, Send, ShoppingCart } from 'lucide-react'
import { useState } from 'react'
import useAbrirChat from '../../hooks/useAbrirChat'
import { useSolicitarCotizacion, useUsoCotizaciones } from '../../hooks/useCotizaciones'
import { useAgregarAlCarrito } from '../../hooks/useCarrito'
import { escalaDe } from '../../utils/escalas'
import { monto } from '../../utils/formato'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import ModalCotizacionTallas from './ModalCotizacionTallas'

/** Bloque de la ficha para el comprador: cotización simple, por tallas y colores, o consulta por chat. */
export default function SolicitarCotizacion({ ficha, alCambiarCantidad }) {
  const abrirChat = useAbrirChat()
  const uso = useUsoCotizaciones().datos
  const { solicitar, solicitarSimple } = useSolicitarCotizacion()
  const [d, setD] = useState({ cantidad: ficha.pedido_minimo, indicaciones: '', solicita_muestra: false })
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  const [tallas, setTallas] = useState(false)
  const agregar = useAgregarAlCarrito()
  const [agregando, setAgregando] = useState(false)

  const simple = async () => {
    setEnviando(true); setErrores({})
    const r = await solicitarSimple({ producto_id: ficha.id, ...d, indicaciones: d.indicaciones || null })
    setErrores(r.errores)
    setEnviando(false)
  }

  const alCarrito = async () => {
    setAgregando(true)
    const r = await agregar({ producto_id: ficha.id, ...d, indicaciones: d.indicaciones || null })
    setErrores(r.errores)
    setAgregando(false)
  }

  const cantidad = Number(d.cantidad) || 0
  const escala = escalaDe(ficha.escalas, cantidad)
  const agotado = uso && uso.limite != null && uso.usadas >= uso.limite

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Cantidad" type="number" min={ficha.pedido_minimo} value={d.cantidad} onChange={(e) => { setD({ ...d, cantidad: e.target.value }); alCambiarCantidad?.(Number(e.target.value) || 0) }} error={errores.cantidad ?? (cantidad < ficha.pedido_minimo ? `El pedido mínimo es de ${ficha.pedido_minimo} unidades.` : undefined)} />
        <Campo etiqueta="Indicaciones" placeholder="Colores, tallas, estampado, plazo deseado…" value={d.indicaciones} onChange={(e) => setD({ ...d, indicaciones: e.target.value })} error={errores.indicaciones} />
      </div>
      {escala && cantidad >= ficha.pedido_minimo && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-control bg-acento/10 px-3 py-2 text-sm">
          <span>{cantidad.toLocaleString('es-PE')} u. × {monto(escala.precio)}</span>
          <span>Estimado: <b className="text-base">{monto(cantidad * escala.precio)}</b> <span className="text-xs text-texto-suave">sin impuestos ni envío</span></span>
        </div>
      )}
      <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={d.solicita_muestra} onChange={(e) => setD({ ...d, solicita_muestra: e.target.checked })} />Quiero una muestra antes de producir (se coordina con el fabricante)</label>
      {uso && <p className="mt-2 text-xs text-texto-suave">Cotizaciones del mes: {uso.usadas}{uso.limite != null ? ` / ${uso.limite}` : ''} · plan {uso.plan}{agotado ? '. Alcanzaste el límite de tu plan.' : ''}</p>}
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <Boton variante="secundario" icono={MessageSquare} onClick={() => abrirChat({ fabricante_id: ficha.fabricante.id })}>Consultar por chat</Boton>
        <Boton variante="secundario" icono={Grid3x3} onClick={() => setTallas(true)}>Elegir tallas y colores</Boton>
        <Boton variante="secundario" icono={ShoppingCart} cargando={agregando} onClick={alCarrito}>Agregar al carrito</Boton>
        <Boton icono={Send} cargando={enviando} disabled={agotado} onClick={simple}>Solicitar cotización</Boton>
      </div>
      {tallas && uso && <ModalCotizacionTallas ficha={ficha} incoterms={uso.incoterms} alCerrar={() => setTallas(false)} alEnviar={solicitar} alCarrito={agregar} />}
    </div>
  )
}
