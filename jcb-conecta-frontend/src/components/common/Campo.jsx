import { useId } from 'react'

/** Campo de formulario con etiqueta, ayuda y error. Pasa el resto de props al input. */
export default function Campo({ etiqueta, error, ayuda, como = 'input', className = '', children, ...props }) {
  const id = useId()
  const Control = como
  const base = 'w-full rounded-control border bg-superficie px-3 py-2 text-sm text-texto outline-none focus:border-primario focus:ring-2 focus:ring-primario/20'
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {etiqueta && <label htmlFor={id} className="text-sm font-medium text-texto">{etiqueta}</label>}
      {children ?? (
        <Control id={id} aria-invalid={Boolean(error)} className={`${base} ${error ? 'border-peligro' : 'border-borde'}`} {...props} />
      )}
      {ayuda && !error && <p className="text-xs text-texto-suave">{ayuda}</p>}
      {error && <p className="text-xs text-peligro" role="alert">{error}</p>}
    </div>
  )
}
