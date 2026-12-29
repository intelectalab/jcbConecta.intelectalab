import { HandCoins } from 'lucide-react'
import { useState } from 'react'
import { CONTRAOFERTA, COTIZACION } from '../../utils/estados'
import { erroresCampos, mensajeError } from '../../utils/errores'
import { monto } from '../../utils/formato'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Insignia from '../common/Insignia'
import CifraViva from '../vida/CifraViva'

/** Negociación del precio: el comprador ve cuánto ahorraría antes de proponer; el fabricante ve cuánto cedería antes de aceptar. */
export default function Negociacion({ q, esComprador, esFabricante, cot }) {
  const sugerido = q.precio_sugerido_contraoferta
  const [abierta, setAbierta] = useState(false)
  const [precio, setPrecio] = useState(sugerido != null ? Number(sugerido).toFixed(2) : '')
  const [comentario, setComentario] = useState('')
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const c = q.contraoferta

  const enviar = async () => {
    setErrores({}); setMensaje(null); setEnviando(true)
    try { await cot.contraofertar(q.id, Number(precio), comentario || null) } catch (e) { setErrores(erroresCampos(e)); setMensaje(mensajeError(e)) } finally { setEnviando(false) }
  }

  if (c) {
    const cede = (Number(q.precio) - Number(c.precio)) * q.cantidad
    const pendiente = c.estado === CONTRAOFERTA.PENDIENTE
    return (
      <section className="rounded-xl border border-borde p-4 text-sm">
        <div className="flex flex-wrap items-center gap-2"><HandCoins className="size-5 text-acento-fuerte" aria-hidden /><span>{esComprador ? 'Propusiste' : 'El comprador propone'} <b className="cifra text-lg">{monto(c.precio)}</b> por unidad</span><Insignia>{c.estado}</Insignia></div>
        {c.comentario && <p className="mt-1 text-texto-suave">«{c.comentario}»</p>}
        {esFabricante && pendiente && (
          <>
            <p className="mt-2">Tu precio es {monto(q.precio)}. Si aceptas, la venta queda en <b>{monto(c.precio * q.cantidad)}</b>, {monto(cede)} menos.</p>
            <div className="mt-3 flex flex-wrap gap-2"><Boton tamano="sm" onClick={() => cot.resolverContraoferta(q.id, true)}>Aceptar {monto(c.precio)}</Boton><Boton variante="secundario" tamano="sm" onClick={() => cot.resolverContraoferta(q.id, false)}>Mantener {monto(q.precio)}</Boton></div>
          </>
        )}
      </section>
    )
  }
  if (!esComprador || q.estado !== COTIZACION.RESPONDIDA) return null
  if (!abierta) {
    return (
      <button type="button" onClick={() => setAbierta(true)} className="flex w-full items-center gap-3 rounded-xl border border-dashed border-acento p-4 text-left text-sm transition hover:bg-acento/8">
        <HandCoins className="size-6 shrink-0 text-acento-fuerte" aria-hidden /><span><b className="block">¿Quieres negociar el precio?</b><span className="text-texto-suave">Propón otro y mira cuánto ahorrarías.</span></span>
      </button>
    )
  }
  const min = Math.floor(q.precio * 80) / 100
  const p = Number(precio) || 0
  const ahorro = (q.precio - p) * q.cantidad
  return (
    <section className="entra rounded-xl border border-acento p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Campo className="w-44" etiqueta="Tu precio por unidad (US$)" type="number" step="0.01" min="0" value={precio} onChange={(e) => setPrecio(e.target.value)} error={errores.precio} />
        <p className="text-right text-sm">{ahorro > 0 ? 'Ahorrarías' : 'Pagarías de más'}<b className={`cifra block text-2xl ${ahorro > 0 ? 'text-exito' : 'text-peligro'}`}><CifraViva valor={monto(Math.abs(ahorro))} /></b></p>
      </div>
      <input type="range" className="regla" min={min} max={q.precio} step="0.01" value={Math.max(min, Math.min(q.precio, p))} onChange={(e) => setPrecio(Number(e.target.value).toFixed(2))} aria-label="Precio propuesto"
        style={{ '--p': `${Math.max(0, Math.min(100, ((p - min) / (q.precio - min || 1)) * 100))}%` }} />
      <div className="flex justify-between text-xs text-texto-suave"><span>{monto(min)}</span><span>Oferta actual {monto(q.precio)}</span></div>
      <Campo className="mt-3" etiqueta="Dale una razón (opcional)" maxLength={255} placeholder="Ej.: es una recompra, pediría cada mes" value={comentario} onChange={(e) => setComentario(e.target.value)} error={errores.comentario} />
      {mensaje && !Object.keys(errores).length && <p className="mt-2 text-sm text-peligro" role="alert">{mensaje}</p>}
      <div className="mt-3 flex justify-end gap-2"><Boton variante="secundario" tamano="sm" onClick={() => setAbierta(false)}>Ahora no</Boton><Boton tamano="sm" cargando={enviando} disabled={p <= 0} onClick={enviar}>Enviar contraoferta</Boton></div>
    </section>
  )
}
