import { Check } from 'lucide-react'
import { Fragment } from 'react'
import { fecha } from '../../utils/formato'

const normal = (p) => (typeof p === 'string' ? { nombre: p } : p)

/**
 * Pasos unidos por el hilo. pasos: textos o { nombre, fecha, nota }. hechos: cuántos ya se cumplieron; el hilo corre hacia el siguiente.
 * vertical: uno por línea, con su fecha y su nota. detenido: el hilo no corre (por ejemplo, un pago por corregir).
 */
export default function Recorrido({ pasos, hechos, vertical = false, detenido = false, etiqueta = 'Avance' }) {
  const lista = pasos.map(normal)
  const sello = (i, medida) => (
    <span className={`grid shrink-0 place-items-center rounded-full ${medida} ${i < hechos ? 'bg-acento text-acento-texto' : i === hechos && !detenido ? 'pulso border-2 border-acento bg-superficie' : 'border-2 border-borde bg-superficie'}`}>
      {i < hechos && <Check className="size-4" aria-hidden />}
    </span>
  )
  const actual = (i) => (i === hechos - 1 ? 'step' : undefined)
  if (vertical) {
    return (
      <ol className="flex flex-col" aria-label={etiqueta}>
        {lista.map((p, i) => (
          <li key={`${i}-${p.nombre}`} className="flex gap-3" aria-current={actual(i)}>
            <span className="flex flex-col items-center">
              {sello(i, 'size-7')}
              {i < lista.length - 1 && <span className={`my-1 min-h-5 w-0.5 flex-1 ${i < hechos - 1 ? 'bg-acento' : 'bg-borde'}`} aria-hidden />}
            </span>
            <span className="pb-3 pt-1 text-sm">
              <span className={i < hechos ? 'font-semibold' : 'text-texto-suave'}>{p.nombre}</span>
              {i < hechos && p.fecha && <span className="block text-xs text-texto-suave">{fecha(p.fecha)}{p.nota ? ` · ${p.nota}` : ''}</span>}
            </span>
          </li>
        ))}
      </ol>
    )
  }
  return (
    <div className="@container">
      <ol className="flex items-start" aria-label={etiqueta}>
        {lista.map((p, i) => (
          <Fragment key={`${i}-${p.nombre}`}>
            {i > 0 && <li aria-hidden className={`hilo mt-3 min-w-2 flex-1 ${i < hechos ? 'text-acento' : i === hechos && !detenido ? 'hilo-corre text-acento' : 'text-borde'}`} />}
            <li className="flex w-16 shrink-0 flex-col items-center gap-1 text-center @sm:w-20" aria-current={actual(i)}>
              {sello(i, 'size-6')}
              <span className={`text-[0.6875rem] leading-tight @sm:text-xs ${i < hechos ? 'font-medium' : 'text-texto-suave'}`}>{p.nombre}</span>
              {i < hechos && p.fecha && <span className="text-[0.6875rem] leading-tight text-texto-suave">{fecha(p.fecha)}</span>}
            </li>
          </Fragment>
        ))}
      </ol>
    </div>
  )
}
