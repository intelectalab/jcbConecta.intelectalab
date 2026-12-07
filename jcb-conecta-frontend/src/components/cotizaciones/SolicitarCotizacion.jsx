import { Grid3x3, MessageSquare, Send } from 'lucide-react'
import { useState } from 'react'
import useAbrirChat from '../../hooks/useAbrirChat'
import { useSolicitarCotizacion, useUsoCotizaciones } from '../../hooks/useCotizaciones'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import ModalCotizacionTallas from './ModalCotizacionTallas'

/** Bloque de la ficha para el comprador: cotización simple, por tallas y colores, o consulta por chat. */
export default function SolicitarCotizacion({ ficha }) {
  const abrirChat = useAbrirChat()
  const uso = useUsoCotizaciones().datos
  const { solicitar, solicitarSimple } = useSolicitarCotizacion()
  const [d, setD] = useState({ cantidad: ficha.pedido_minimo, indicaciones: '', solicita_muestra: false })
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  const [tallas, setTallas] = useState(false)

  const simple = async () => {
    setEnviando(true); setErrores({})
    const r = await solicitarSimple({ producto_id: ficha.id, ...d, indicaciones: d.indicaciones || null })
    setErrores(r.errores)
    setEnviando(false)
  }

  const agotado = uso && uso.limite != null && uso.usadas >= uso.limite

  return (
    <section className="border-t border-borde pt-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Cantidad" type="number" min={ficha.pedido_minimo} value={d.cantidad} onChange={(e) => setD({ ...d, cantidad: e.target.value })} error={errores.cantidad} />
        <Campo etiqueta="Indicaciones" placeholder="Colores, tallas, estampado, plazo deseado…" value={d.indicaciones} onChange={(e) => setD({ ...d, indicaciones: e.target.value })} error={errores.indicaciones} />
      </div>
      <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={d.solicita_muestra} onChange={(e) => setD({ ...d, solicita_muestra: e.target.checked })} />Quiero una muestra antes de producir (se coordina con el fabricante)</label>
      {uso && <p className="mt-2 text-xs text-texto-suave">Cotizaciones del mes: {uso.usadas}{uso.limite != null ? ` / ${uso.limite}` : ''} · plan {uso.plan}{agotado ? '. Alcanzaste el límite de tu plan.' : ''}</p>}
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <Boton variante="secundario" icono={MessageSquare} onClick={() => abrirChat({ fabricante_id: ficha.fabricante.id })}>Consultar por chat</Boton>
        <Boton variante="secundario" icono={Grid3x3} disabled={agotado} onClick={() => setTallas(true)}>Cotización por tallas y colores</Boton>
        <Boton icono={Send} cargando={enviando} disabled={agotado} onClick={simple}>Solicitar cotización</Boton>
      </div>
      {tallas && uso && <ModalCotizacionTallas ficha={ficha} incoterms={uso.incoterms} alCerrar={() => setTallas(false)} alEnviar={solicitar} />}
    </section>
  )
}
