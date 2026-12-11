import { fecha } from '../../utils/formato'

/**
 * Línea de tiempo del tracking por tramos (F2-4). tramos: [{ nombre, fecha, nota }]; actual: índice del tramo alcanzado.
 * Los tramos alcanzados van con su fecha; el actual, resaltado; los siguientes, atenuados.
 */
export default function LineaTramos({ tramos, actual }) {
  return (
    <ol className="relative flex flex-col gap-3 border-l-2 border-borde pl-5" aria-label="Tramos del envío">
      {tramos.map((t, i) => {
        const hecho = i <= actual
        return (
          <li key={`${i}-${t.nombre}`} className="relative" aria-current={i === actual ? 'step' : undefined}>
            <span className={`absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 ${i === actual ? 'border-acento bg-acento' : hecho ? 'border-primario bg-primario' : 'border-borde bg-superficie'}`} aria-hidden />
            <div className={`text-sm ${i === actual ? 'font-semibold' : hecho ? '' : 'text-texto-suave'}`}>{t.nombre}</div>
            {hecho && t.fecha && <div className="text-xs text-texto-suave">{fecha(t.fecha)}{t.nota ? ` · ${t.nota}` : ''}</div>}
          </li>
        )
      })}
    </ol>
  )
}
