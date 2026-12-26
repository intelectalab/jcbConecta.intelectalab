import { fecha, monto } from '../../utils/formato'
import { InsigniaRiesgo } from './Avance'

/** Tablero por hito: una columna por etapa (0 a 6). porEtapa: cuántas hay en cada una; se muestran las primeras. */
export default function TableroOrdenes({ etapas, ordenes, porEtapa, parte, alAbrir }) {
  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {etapas.map((etapa, i) => {
        const lista = ordenes.filter((o) => o.hito === i)
        const total = porEtapa?.[i] ?? lista.length
        return (
          <section key={etapa} className="flex w-60 shrink-0 flex-col gap-2 rounded-tarjeta bg-superficie-alt p-2" aria-label={etapa}>
            <h3 className="flex items-center justify-between px-1 text-xs font-semibold text-texto-suave">{etapa}<span>{total}</span></h3>
            {lista.map((o) => (
              <button key={o.id} type="button" onClick={() => alAbrir(o.id)} className="flex flex-col gap-1 rounded-control border border-borde bg-superficie p-3 text-left text-sm hover:border-primario">
                <span className="flex items-center justify-between gap-2"><b>{o.codigo}</b><InsigniaRiesgo riesgo={o.riesgo} /></span>
                <span className="text-texto-suave">{o.producto} · {o.cantidad.toLocaleString('es-PE')} u.</span>
                <span className="text-xs text-texto-suave">{parte === 'comprador' ? o.fabricante : o.comprador}</span>
                <span className="flex items-center justify-between"><b>{monto(o.total)}</b><span className="text-xs text-texto-suave">{fecha(o.entrega_prometida)}</span></span>
              </button>
            ))}
            {total > lista.length && <p className="px-1 text-xs text-texto-suave">Se muestran {lista.length}. Usa los filtros o la vista Tabla para ver las demás.</p>}
            {!lista.length && <p className="px-1 text-xs text-texto-suave">Sin órdenes.</p>}
          </section>
        )
      })}
    </div>
  )
}
