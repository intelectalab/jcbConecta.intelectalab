import { Search, X } from 'lucide-react'

const CONTROL = 'h-9 rounded-control border border-borde bg-superficie px-3 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20'

/**
 * Barra de filtros de una lista: búsqueda, desplegables y «Limpiar filtros».
 * f: el resultado de useFiltrosLista. extra: controles propios de la pantalla (por ejemplo, un rango de fechas).
 * busquedaServidor: { texto, setTexto } cuando la búsqueda la hace la API; «Limpiar filtros» también la borra.
 */
export default function BarraFiltros({ f, placeholder = 'Buscar', extra, conBusqueda = true, busquedaServidor }) {
  const hayFiltros = f.activos > 0 || Boolean(busquedaServidor?.texto)
  const limpiar = () => { f.limpiar(); busquedaServidor?.setTexto('') }
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2" role="search">
      {conBusqueda && (
        <label className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-texto-suave" aria-hidden />
          <input type="search" value={f.busqueda} onChange={(e) => f.buscar(e.target.value)} placeholder={placeholder} aria-label={placeholder}
            className={`${CONTROL} w-full pl-8`} />
        </label>
      )}
      {f.filtros.map((x) => (
        <select key={x.clave} value={x.valor} onChange={(e) => f.cambiar(x.clave, e.target.value)} aria-label={x.etiqueta}
          className={`${CONTROL} max-w-full ${x.valor ? 'border-primario font-medium' : 'text-texto-suave'}`}>
          <option value="">{x.todos ?? `${x.etiqueta}: todos`}</option>
          {x.opciones.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ))}
      {extra}
      {hayFiltros && (
        <button type="button" onClick={limpiar} className="inline-flex h-9 items-center gap-1 rounded-control px-2 text-sm text-texto-suave hover:bg-superficie-alt hover:text-texto">
          <X className="size-4" aria-hidden />Limpiar filtros
        </button>
      )}
      <span className="ml-auto text-xs text-texto-suave" aria-live="polite">{f.filtrados.length === f.total ? `${f.total} en total` : `${f.filtrados.length} de ${f.total}`}</span>
    </div>
  )
}
