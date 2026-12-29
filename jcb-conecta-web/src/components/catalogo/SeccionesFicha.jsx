import { escalaDe } from '../../utils/escalas'
import { duracion, monto } from '../../utils/formato'
import { colorPrenda } from '../../utils/variantes'

/** Sección de la ficha con su título en una banda, para distinguir una de otra (V2). */
export function Seccion({ titulo, icono: Icono, nota, children }) {
  return (
    <section className="overflow-hidden rounded-tarjeta border border-borde">
      <h3 className="flex items-center gap-2 border-b border-borde bg-primario/5 px-4 py-2.5 text-sm font-semibold text-primario">
        <Icono className="size-4 text-acento-fuerte" aria-hidden />{titulo}
        {nota && <span className="ml-auto text-xs font-normal text-texto-suave">{nota}</span>}
      </h3>
      <div className="p-4">{children}</div>
    </section>
  )
}

/** Stock declarado por color y talla: verde si alcanza el pedido mínimo, ámbar si es menos; sin stock, se produce a pedido. */
export function TablaStock({ variantes: v, minimo, elegido, alElegir }) {
  const celda = (s) => {
    if (s === undefined) return <span className="text-texto-suave">—</span>
    if (s === 0) return <span className="inline-block min-w-16 rounded-control border border-dashed border-borde px-2 py-0.5 text-xs text-texto-suave">A pedido</span>
    return <span className={`inline-block min-w-16 rounded-control px-2 py-1 font-semibold ${s >= minimo ? 'bg-exito-fondo text-exito' : 'bg-aviso-fondo text-aviso'}`}>{s.toLocaleString('es-PE')}</span>
  }
  const total = (c) => v.tallas.reduce((a, t) => a + (v.stock[`${c}|${t}`] ?? 0), 0)
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-primario text-xs text-primario-texto">
              <th className="rounded-l-control px-3 py-2 text-left font-medium">Color</th>
              {v.tallas.map((t) => <th key={t} className="px-2 py-2 text-center font-medium">{t}</th>)}
              <th className="rounded-r-control px-3 py-2 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {v.colores.map((c) => (
              <tr key={c} onClick={alElegir ? () => alElegir(c) : undefined} className={`border-b border-borde transition last:border-0 ${alElegir ? 'cursor-pointer hover:bg-acento/8' : ''} ${elegido === c ? 'bg-acento/10' : ''}`}>
                <td className="whitespace-nowrap px-3 py-2 font-medium">
                  <span className="inline-flex items-center gap-2">{colorPrenda(c) && <span className="size-4 rounded-full border border-borde" style={{ background: colorPrenda(c) }} aria-hidden />}{c}</span>
                </td>
                {v.tallas.map((t) => <td key={t} className="px-2 py-2 text-center">{celda(v.stock[`${c}|${t}`])}</td>)}
                <td className="px-3 py-2 text-right font-semibold">{total(c).toLocaleString('es-PE')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-texto-suave">Stock declarado por el fabricante, en unidades. En ámbar: menos que el pedido mínimo ({minimo} u.).</p>
    </>
  )
}

/** Escalas de precio: cuánto baja la unidad al pedir más. Con alElegir, al tocar una se toma su cantidad. */
export function EscalasPrecio({ escalas, cantidad, alElegir }) {
  const vigente = escalaDe(escalas, cantidad)
  const base = escalas[0]?.precio
  return (
    <>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {escalas.map((e) => {
          const activa = e === vigente
          const ahorro = base ? Math.round((1 - e.precio / base) * 100) : 0
          const Caja = alElegir ? 'button' : 'div'
          return (
            <li key={e.desde}>
              <Caja {...(alElegir ? { type: 'button', onClick: () => alElegir(e.desde), 'aria-pressed': activa } : {})}
                className={`w-full rounded-control border px-3 py-2.5 text-left transition ${activa ? 'border-acento bg-acento/10 ring-1 ring-acento' : 'border-borde'} ${alElegir ? 'hover:-translate-y-0.5 hover:border-acento hover:shadow-md' : ''}`}>
                <span className="flex items-center justify-between gap-2 text-xs text-texto-suave">{e.hasta ? `${e.desde} a ${e.hasta} u.` : `${e.desde} u. o más`}{ahorro > 0 && <b className="text-exito">−{ahorro} %</b>}</span>
                <span className="cifra block text-lg font-semibold">{monto(e.precio)}</span>
              </Caja>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-xs text-texto-suave">{alElegir ? 'Toca una escala para usar su cantidad. ' : ''}Precios referenciales; el fabricante confirma en su cotización.</p>
    </>
  )
}

export function VideoProducto({ f }) {
  return (
    <>
      {f.video ? (
        <video src={f.video.url} controls preload="metadata" className="aspect-video max-h-80 w-full rounded-tarjeta bg-black object-contain" aria-label={`Video de ${f.nombre}`} />
      ) : <p className="text-sm text-texto-suave">Este producto no tiene video.</p>}
      <p className="mt-1 text-xs text-texto-suave">Duración máxima del video en el plan {f.plan_fabricante}: {duracion(f.video_max_plan)}</p>
    </>
  )
}
