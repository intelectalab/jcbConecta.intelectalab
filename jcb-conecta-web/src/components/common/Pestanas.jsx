/** Pestañas simples. opciones: [{ clave, etiqueta }] */
export default function Pestanas({ opciones, activa, alCambiar }) {
  return (
    <div className="mb-4 flex flex-wrap gap-1 border-b border-borde" role="tablist">
      {opciones.map((o) => (
        <button
          key={o.clave}
          type="button"
          role="tab"
          aria-selected={activa === o.clave}
          onClick={() => alCambiar(o.clave)}
          className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition ${activa === o.clave ? 'border-acento text-primario' : 'border-transparent text-texto-suave hover:border-borde hover:text-texto'}`}
        >
          {o.etiqueta}
        </button>
      ))}
    </div>
  )
}
