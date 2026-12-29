import { ChevronDown, ChevronsUpDown, ChevronUp } from 'lucide-react'
import { Esqueleto } from './Cargando'
import EstadoVacio from './EstadoVacio'
import Paginacion from './Paginacion'

/** Textos largos: van debajo de su nombre, a todo el ancho de la tarjeta. */
const ANCHAS = new Set(['detalle', 'respuesta', 'texto', 'accion', 'pregunta'])
const celda = (c, f) => (c.render ? c.render(f) : f[c.clave])
const esAccion = (c) => c.titulo === '' || c.clave === 'acciones'

/**
 * Lista de datos en tarjetas, para todos los roles (D-60). tabular: tabla de filas y columnas, solo para las cuentas con saldo acumulado.
 * columnas: [{ clave, titulo, render?: (fila) => node, className?, ordenable? }]. La primera es el título de la tarjeta; «Estado» va arriba
 * a la derecha y las acciones, sin título, abajo.
 * paginacion: { current_page, last_page, total } y alCambiarPagina. orden: { clave, dir: 'asc' | 'desc' } y alOrdenar(clave).
 * alFila: la tarjeta entera abre el detalle.
 */
export default function Tabla({ columnas, filas, cargando, vacio = 'No hay registros.', claveFila = 'id', paginacion, alCambiarPagina, orden, alOrdenar, alFila, tabular = false }) {
  if (cargando && !filas?.length) return <Esqueleto />
  if (!filas?.length) return <EstadoVacio mensaje={vacio} />
  if (tabular) return <Filas {...{ columnas, filas, cargando, claveFila, paginacion, alCambiarPagina, orden, alOrdenar, alFila }} />
  const [titulo, ...resto] = columnas
  const estado = resto.find((c) => c.clave === 'estado' && c.titulo === 'Estado')
  const acciones = resto.filter(esAccion)
  const datos = resto.filter((c) => c !== estado && !esAccion(c))
  return (
    <div>
      {alOrdenar && <OrdenarPor columnas={columnas} orden={orden} alOrdenar={alOrdenar} />}
      <ul className={`grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-3 ${cargando ? 'opacity-60' : ''}`}>
        {filas.map((f, i) => (
          <li key={f[claveFila]} style={{ '--i': i }} onClick={alFila ? () => alFila(f) : undefined} tabIndex={alFila ? 0 : undefined} onKeyDown={alFila ? (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) alFila(f) } : undefined}
            className={`entra flex min-w-0 flex-col rounded-tarjeta border border-borde bg-superficie p-4 text-sm ${alFila ? 'producto cursor-pointer' : ''}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 break-words text-base font-semibold [&_.text-xs]:font-normal">{celda(titulo, f)}</div>
              {estado && <div className="max-w-[55%] shrink-0 text-right">{celda(estado, f)}</div>}
            </div>
            {datos.length > 0 && (
              <dl className="mt-3 flex flex-col gap-2 border-t border-borde pt-3">
                {datos.map((c) => (
                  <div key={c.clave} className={ANCHAS.has(c.clave) ? '' : 'flex items-start justify-between gap-3'}>
                    <dt className="shrink-0 text-texto-suave">{c.titulo}</dt>
                    <dd className={`min-w-0 break-words ${ANCHAS.has(c.clave) ? '' : 'text-right'}`}>{celda(c, f) ?? '—'}</dd>
                  </div>
                ))}
              </dl>
            )}
            {acciones.map((c) => {
              const nodo = celda(c, f)
              return nodo && <div key={c.clave} className="mt-auto pt-3 [&>div]:flex-wrap empty:hidden">{nodo}</div>
            })}
          </li>
        ))}
      </ul>
      <Paginacion paginacion={paginacion} alCambiar={alCambiarPagina} />
    </div>
  )
}

/** Orden de las tarjetas. Al elegir de nuevo el mismo dato, con el botón, se invierte. */
export function OrdenarPor({ columnas, orden, alOrdenar }) {
  const Sentido = orden?.dir === 'asc' ? ChevronUp : ChevronDown
  return (
    <div className="mb-3 flex items-center gap-2 text-sm text-texto-suave">
      <label className="flex items-center gap-2">Ordenar por
        <select className="h-9 rounded-control border border-borde bg-superficie px-2 text-texto outline-none focus:border-primario" value={orden?.clave ?? ''} onChange={(e) => alOrdenar(e.target.value)}>
          {columnas.filter((c) => c.ordenable).map((c) => <option key={c.clave} value={c.clave}>{c.titulo}</option>)}
        </select>
      </label>
      {orden && <button type="button" onClick={() => alOrdenar(orden.clave)} aria-label={orden.dir === 'asc' ? 'De menor a mayor. Invertir' : 'De mayor a menor. Invertir'} title="Invertir el orden" className="grid size-9 place-items-center rounded-control border border-borde bg-superficie hover:border-acento"><Sentido className="size-4" aria-hidden /></button>}
    </div>
  )
}

function Filas({ columnas, filas, cargando, claveFila, paginacion, alCambiarPagina, orden, alOrdenar, alFila }) {
  return (
    <div>
      <div className="overflow-x-auto rounded-tarjeta border border-borde bg-superficie">
        <table className="w-full text-left text-sm">
          <thead className="bg-superficie-alt text-xs text-texto-suave">
            <tr>{columnas.map((c) => (
              <th key={c.clave} scope="col" className={`px-3 py-2 font-medium ${c.className ?? ''}`}
                aria-sort={orden?.clave === c.clave ? (orden.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                {c.ordenable && alOrdenar ? (
                  <button type="button" className="inline-flex items-center gap-1 hover:text-texto" onClick={() => alOrdenar(c.clave)}>
                    {c.titulo}
                    {orden?.clave === c.clave ? (orden.dir === 'asc' ? <ChevronUp className="size-3" aria-hidden /> : <ChevronDown className="size-3" aria-hidden />) : <ChevronsUpDown className="size-3 opacity-50" aria-hidden />}
                  </button>
                ) : c.titulo}
              </th>
            ))}</tr>
          </thead>
          <tbody className={cargando ? 'opacity-60' : ''}>
            {filas.map((f, i) => (
              <tr key={f[claveFila]} style={{ '--i': i }} className={`entra border-t border-borde transition-colors ${alFila ? 'fila-viva cursor-pointer hover:bg-acento/8 focus-visible:bg-acento/8' : ''}`} onClick={alFila ? () => alFila(f) : undefined}
                tabIndex={alFila ? 0 : undefined} onKeyDown={alFila ? (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) alFila(f) } : undefined}>
                {columnas.map((c) => <td key={c.clave} className={`px-3 py-3 align-middle ${c.className ?? ''}`}>{c.render ? c.render(f) : f[c.clave]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Paginacion paginacion={paginacion} alCambiar={alCambiarPagina} />
    </div>
  )
}
