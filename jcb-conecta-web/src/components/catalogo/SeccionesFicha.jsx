import { escalaDe } from '../../utils/escalas'
import { duracion, monto } from '../../utils/formato'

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

/** Muestra de los colores más comunes de las prendas; los demás se ven sin muestra. */
const COLORES = {
  negro: '#111827', blanco: '#ffffff', gris: '#9ca3af', plomo: '#6b7280', azul: '#1d4ed8', celeste: '#7dd3fc', marino: '#1e3a5f', rojo: '#dc2626',
  vino: '#7f1d1d', guinda: '#7f1d1d', rosado: '#f9a8d4', rosa: '#f9a8d4', fucsia: '#db2777', verde: '#15803d', amarillo: '#facc15', mostaza: '#ca8a04',
  naranja: '#f97316', morado: '#7e22ce', lila: '#c4b5fd', beige: '#e7d8c0', crema: '#f5efe0', marron: '#78350f', camel: '#c19a6b',
}
const muestra = (nombre) => {
  const palabras = nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s+/)
  return COLORES[palabras.findLast((p) => COLORES[p])] ?? null
}

/** Stock declarado por color y talla: verde si alcanza el pedido mínimo, ámbar si es menos y rojo si está agotado. */
export function TablaStock({ variantes: v, minimo }) {
  const celda = (s) => {
    if (s === undefined) return <span className="text-texto-suave">—</span>
    if (s === 0) return <span className="inline-block min-w-16 rounded-control bg-peligro-fondo px-2 py-1 text-xs font-medium text-peligro">Agotado</span>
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
              <tr key={c} className="border-b border-borde last:border-0">
                <td className="whitespace-nowrap px-3 py-2 font-medium">
                  <span className="inline-flex items-center gap-2">{muestra(c) && <span className="size-4 rounded-full border border-borde" style={{ background: muestra(c) }} aria-hidden />}{c}</span>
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

/** Escalas de precio en tarjetas; se resalta la que corresponde a la cantidad elegida. */
export function EscalasPrecio({ escalas, cantidad }) {
  const vigente = escalaDe(escalas, cantidad)
  return (
    <>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {escalas.map((e) => {
          const activa = e === vigente
          return (
            <li key={e.desde} className={`rounded-control border px-3 py-2 ${activa ? 'border-acento bg-acento/10' : 'border-borde'}`}>
              <div className="text-xs text-texto-suave">{e.hasta ? `${e.desde} a ${e.hasta} u.` : `${e.desde} u. o más`}</div>
              <div className="text-base font-semibold">{monto(e.precio)}<span className="text-xs font-normal text-texto-suave"> / ud</span></div>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-xs text-texto-suave">Escalas referenciales; el fabricante confirma en su cotización.</p>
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
