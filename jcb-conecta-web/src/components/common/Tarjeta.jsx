/** Contenedor con título opcional y acciones a la derecha. */
export default function Tarjeta({ titulo, acciones, children, className = '' }) {
  return (
    <section className={`rounded-tarjeta border border-borde bg-superficie p-4 sm:p-5 ${className}`}>
      {(titulo || acciones) && (
        <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {titulo && <h3 className="text-base font-semibold">{titulo}</h3>}
          {acciones && <div className="flex items-center gap-2">{acciones}</div>}
        </header>
      )}
      {children}
    </section>
  )
}
