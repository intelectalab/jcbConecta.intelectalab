import { Grid3x3, MessageSquare, Minus, Plus, Send, ShoppingCart, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import useAbrirChat from '../../hooks/useAbrirChat'
import { useAgregarAlCarrito } from '../../hooks/useCarrito'
import { useSolicitarCotizacion, useUsoCotizaciones } from '../../hooks/useCotizaciones'
import { escalaDe, siguienteEscala } from '../../utils/escalas'
import { monto } from '../../utils/formato'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import CifraViva from '../vida/CifraViva'
import ModalCotizacionTallas from './ModalCotizacionTallas'

const PEDIDOS = ['Con estampado', 'Con mi etiqueta', 'Empaque individual', 'Lo necesito pronto']

/** Bloque de la ficha para el comprador: elige la cantidad viendo el costo, qué gana si pide más, y envía la solicitud. */
export default function SolicitarCotizacion({ ficha, cantidad, color, alCambiarCantidad }) {
  const abrirChat = useAbrirChat()
  const uso = useUsoCotizaciones().datos
  const { solicitar, solicitarSimple } = useSolicitarCotizacion()
  const [d, setD] = useState({ indicaciones: '', solicita_muestra: false })
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  const [tallas, setTallas] = useState(false)
  const agregar = useAgregarAlCarrito()
  const [agregando, setAgregando] = useState(false)
  const minimo = ficha.pedido_minimo
  const tope = Math.max(ficha.escalas.at(-1).desde * 1.5, minimo * 4, Number(cantidad) || 0)
  const n = Number(cantidad) || 0
  const escala = n >= minimo ? escalaDe(ficha.escalas, n) : null
  const proxima = escala && siguienteEscala(ficha.escalas, n)
  const agotado = uso && uso.limite != null && uso.usadas >= uso.limite
  const paso = Math.max(1, Math.round(minimo / 10))

  // El color elegido arriba pasa a las indicaciones, a la vista, para que el fabricante lo reciba.
  useEffect(() => {
    if (color) setD((x) => (x.indicaciones.toLowerCase().includes(color.toLowerCase()) ? x : { ...x, indicaciones: [x.indicaciones, `Color ${color}`].filter(Boolean).join('. ') }))
  }, [color])

  const alternar = (texto) => setD((x) => {
    const partes = x.indicaciones.split('. ').filter(Boolean)
    return { ...x, indicaciones: (partes.includes(texto) ? partes.filter((p) => p !== texto) : [...partes, texto]).join('. ') }
  })
  const simple = async () => {
    setEnviando(true); setErrores({})
    const r = await solicitarSimple({ producto_id: ficha.id, cantidad: n, ...d, indicaciones: d.indicaciones || null })
    setErrores(r.errores)
    setEnviando(false)
  }
  const alCarrito = async () => {
    setAgregando(true); setErrores({})
    const r = await agregar({ producto_id: ficha.id, cantidad: n, ...d, indicaciones: d.indicaciones || null })
    setErrores(r.errores)
    setAgregando(false)
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="block text-sm font-medium">¿Cuántas unidades?</span>
            <div className="mt-1 inline-flex items-center rounded-control border border-borde focus-within:border-acento">
              <button type="button" aria-label={`Quitar ${paso}`} onClick={() => alCambiarCantidad(Math.max(minimo, n - paso))} className="p-3 hover:text-acento-fuerte"><Minus className="size-4" /></button>
              <input type="number" min={minimo} value={cantidad || ''} onChange={(e) => alCambiarCantidad(Number(e.target.value) || 0)} aria-label="Cantidad" className="cifra w-24 bg-transparent text-center text-xl font-semibold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
              <button type="button" aria-label={`Sumar ${paso}`} onClick={() => alCambiarCantidad(n + paso)} className="p-3 hover:text-acento-fuerte"><Plus className="size-4" /></button>
            </div>
          </div>
          {escala && (
            <div className="text-right">
              <div className="cifra text-2xl font-semibold"><CifraViva valor={monto(n * escala.precio)} /></div>
              <div className="text-xs text-texto-suave">{monto(escala.precio)} por unidad · sin impuestos ni envío</div>
            </div>
          )}
        </div>
        <input type="range" className="regla mt-2" min={minimo} max={tope} step={paso} value={Math.max(minimo, Math.min(tope, n))} onChange={(e) => alCambiarCantidad(Number(e.target.value))} aria-label="Cantidad"
          style={{ '--p': `${Math.max(0, Math.min(100, ((n - minimo) / (tope - minimo)) * 100))}%` }} />
        {(errores.cantidad || n < minimo) && <p className="text-sm text-peligro" role="alert">{errores.cantidad ?? `El pedido mínimo es de ${minimo} unidades.`}</p>}
        {proxima && (
          <button type="button" onClick={() => alCambiarCantidad(proxima.desde)} className="entra flex w-full items-start gap-2 rounded-control bg-exito-fondo px-3 py-2 text-left text-sm text-exito transition hover:brightness-95">
            <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>Con <b>{(proxima.desde - n).toLocaleString('es-PE')} unidades más</b> la prenda baja a <b>{monto(proxima.precio)}</b>. Toca para pedir {proxima.desde.toLocaleString('es-PE')}.</span>
          </button>
        )}
      </div>
      <div>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {PEDIDOS.map((x) => <button key={x} type="button" onClick={() => alternar(x)} aria-pressed={d.indicaciones.includes(x)} className={`rounded-full border px-3 py-1 text-sm transition ${d.indicaciones.includes(x) ? 'border-acento bg-acento/15 font-medium' : 'border-borde text-texto-suave hover:border-acento'}`}>{x}</button>)}
        </div>
        <Campo etiqueta="Cuéntale al fabricante qué necesitas" como="textarea" rows={2} maxLength={1000} placeholder="Colores, tallas, estampado, plazo deseado…" value={d.indicaciones} onChange={(e) => setD({ ...d, indicaciones: e.target.value })} error={errores.indicaciones} />
        <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={d.solicita_muestra} onChange={(e) => setD({ ...d, solicita_muestra: e.target.checked })} />Quiero una muestra antes de producir</label>
      </div>
      {uso && <p className="text-xs text-texto-suave">Cotizaciones del mes: {uso.usadas}{uso.limite != null ? ` de ${uso.limite}` : ''} · plan {uso.plan}{agotado ? '. Alcanzaste el límite de tu plan.' : ''}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Boton variante="secundario" icono={MessageSquare} onClick={() => abrirChat({ fabricante_id: ficha.fabricante.id })}>Preguntar por chat</Boton>
        <Boton variante="secundario" icono={Grid3x3} disabled={!uso} onClick={() => setTallas(true)}>Detallar tallas y colores</Boton>
        <Boton variante="secundario" icono={ShoppingCart} cargando={agregando} disabled={n < minimo} onClick={alCarrito}>Agregar al carrito</Boton>
        <Boton icono={Send} cargando={enviando} disabled={agotado || n < minimo} onClick={simple}>Solicitar cotización</Boton>
      </div>
      {tallas && uso && <ModalCotizacionTallas ficha={ficha} incoterms={uso.incoterms} alCerrar={() => setTallas(false)} alEnviar={solicitar} alCarrito={agregar} />}
    </div>
  )
}
