import { ChevronDown, ChevronsUpDown, ChevronUp } from 'lucide-react'
import { Esqueleto } from './Cargando'
import EstadoVacio from './EstadoVacio'
import Paginacion from './Paginacion'

/**
 * Tabla de datos.
 * columnas: [{ clave, titulo, render?: (fila) => node, className?, ordenable? }]
 * paginacion: respuesta paginada de Laravel ({ current_page, last_page, total }) y alCambiarPagina.
 * orden: { clave, dir: 'asc' | 'desc' } y alOrdenar(clave) para las columnas ordenables.
 */
export default function Tabla({ columnas, filas, cargando, vacio = 'No hay registros.', claveFila = 'id', paginacion, alCambiarPagina, orden, alOrdenar, alFila }) {
  if (cargando && !filas?.length) return <Esqueleto />
  if (!filas?.length) return <EstadoVacio mensaje={vacio} />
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
