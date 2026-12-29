import { Check, Scale } from 'lucide-react'
import { useState } from 'react'
import { monto } from '../../utils/formato'
import Boton from '../common/Boton'
import Modal from '../common/Modal'
import ImagenProducto from '../vida/ImagenProducto'
import { tipoPrenda } from '../vida/Prenda'

const MAXIMO = 3

/** Qué prenda es: la categoría del producto. */
const prenda = (q) => q.categoria ?? tipoPrenda(q.producto)

/** Las primeras de la prenda con más ofertas: solo tiene sentido comparar precios de la misma prenda. */
function iniciales(cotizaciones) {
  const porPrenda = new Map()
  for (const q of cotizaciones) porPrenda.set(prenda(q), [...(porPrenda.get(prenda(q)) ?? []), q])
  const grupos = [...porPrenda.values()].sort((a, b) => b.length - a.length)
  return (grupos[0].length > 1 ? grupos[0] : cotizaciones).slice(0, MAXIMO).map((q) => q.id)
}

/** Compara hasta 3 ofertas recibidas lado a lado: precio, total y plazo, con la mejor de cada una señalada. */
export default function Comparador({ cotizaciones, alCerrar, alAbrir }) {
  const [ids, setIds] = useState(() => iniciales(cotizaciones))
  const elegidas = cotizaciones.filter((q) => ids.includes(q.id))
  const mismaPrenda = new Set(elegidas.map(prenda)).size === 1
  const mismaCantidad = new Set(elegidas.map((q) => q.cantidad)).size === 1
  const mejor = (k) => (elegidas.length > 1 ? Math.min(...elegidas.map((q) => Number(q[k]))) : null)
  const [precio, total, plazo] = [mismaPrenda ? mejor('precio') : null, mismaPrenda && mismaCantidad ? mejor('total') : null, mejor('plazo_dias')]
  const alternar = (id) => setIds((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id].slice(-MAXIMO)))
  const fila = (nombre, texto, gana, sello) => (
    <div className={`rounded-control px-3 py-2 ${gana ? 'bg-exito-fondo' : ''}`}><dt className="flex items-center justify-between text-xs text-texto-suave">{nombre}{gana && <span className="inline-flex items-center gap-1 font-medium text-exito"><Check className="size-3" aria-hidden />{sello}</span>}</dt><dd className="cifra font-semibold">{texto}</dd></div>
  )
  return (
    <Modal abierto titulo="Compara tus ofertas" icono={Scale} alCerrar={alCerrar} ancho="max-w-4xl">
      {cotizaciones.length > 2 && (
        <div className="mb-4 flex flex-wrap gap-1.5">{cotizaciones.map((q) => <button key={q.id} type="button" onClick={() => alternar(q.id)} aria-pressed={ids.includes(q.id)} className={`rounded-full border px-3 py-1 text-sm transition ${ids.includes(q.id) ? 'border-acento bg-acento/15 font-medium' : 'border-borde text-texto-suave hover:border-acento'}`}>{q.codigo} · {q.fabricante}</button>)}</div>
      )}
      <div className="grid gap-3 sm:auto-cols-fr sm:grid-flow-col">
        {elegidas.map((q, i) => (
          <article key={q.id} style={{ '--i': i }} className="entra flex flex-col rounded-xl border border-borde p-3">
            <ImagenProducto src={q.imagen} nombre={q.producto} className="mb-3 h-36 w-full rounded-control" />
            <b className="line-clamp-1">{q.producto}</b><span className="mb-2 text-xs text-texto-suave">{q.fabricante} · {q.cantidad.toLocaleString('es-PE')} u.</span>
            <dl className="mb-3 flex flex-1 flex-col gap-1">
              {fila('Por unidad', monto(q.precio), Number(q.precio) === precio, 'Menor precio')}
              {fila('Total', monto(q.total), Number(q.total) === total, 'Menor desembolso')}
              {fila('Plazo', `${q.plazo_dias} días`, Number(q.plazo_dias) === plazo, 'Más rápido')}
            </dl>
            <Boton tamano="sm" onClick={() => alAbrir(q.id)}>Abrir {q.codigo}</Boton>
          </article>
        ))}
      </div>
      <p className="mt-3 text-xs text-texto-suave">{!mismaPrenda ? 'Son prendas distintas: no comparamos sus precios.' : !mismaCantidad ? 'Las cantidades son distintas: fíjate en el precio por unidad, no en el total.' : 'Misma prenda y misma cantidad: puedes comparar todo.'}</p>
    </Modal>
  )
}
