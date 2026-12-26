/** Anterior y siguiente. paginacion: { current_page, last_page, total }. Con una sola página no se muestra. */
export default function Paginacion({ paginacion, alCambiar }) {
  if (!paginacion || paginacion.last_page <= 1) return null
  const { current_page: actual, last_page: ultima, total } = paginacion
  const boton = 'rounded-control border border-borde px-3 py-1 disabled:opacity-50'
  return (
    <nav className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-texto-suave" aria-label="Paginación">
      <span>{total} registro(s) · página {actual} de {ultima}</span>
      <div className="flex gap-2">
        <button type="button" className={boton} disabled={actual <= 1} onClick={() => alCambiar(actual - 1)}>Anterior</button>
        <button type="button" className={boton} disabled={actual >= ultima} onClick={() => alCambiar(actual + 1)}>Siguiente</button>
      </div>
    </nav>
  )
}
