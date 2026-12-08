/** Título y descripción de la pantalla, con acciones a la derecha. */
export default function EncabezadoPagina({ titulo, descripcion, acciones }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="titular-pagina text-2xl leading-tight">{titulo}</h1>
        {descripcion && <p className="mt-1.5 max-w-3xl text-sm text-texto-suave">{descripcion}</p>}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
    </div>
  )
}
