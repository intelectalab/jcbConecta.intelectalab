import { cloneElement, isValidElement, useId } from 'react'

/**
 * Campo de formulario con etiqueta, ayuda y error. Pasa el resto de props al input.
 * opciones: [{ value, label }] o textos: lo convierte en un desplegable (select).
 * Un control propio va como único hijo y queda enlazado con la etiqueta (E73): los de react-select reciben su id en inputId.
 */
export default function Campo({ etiqueta, error, ayuda, como = 'input', opciones, className = '', children, ...props }) {
  const id = useId()
  const Control = opciones ? 'select' : como
  const base = 'w-full rounded-control border bg-superficie px-3 py-2 text-sm text-texto outline-none focus:border-primario focus:ring-2 focus:ring-primario/20'
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {etiqueta && <label htmlFor={id} className="text-sm font-medium text-texto">{etiqueta}</label>}
      {isValidElement(children) ? cloneElement(children, typeof children.type === 'string' ? { id, 'aria-invalid': Boolean(error) } : { inputId: id }) : children ?? (
        <Control id={id} aria-invalid={Boolean(error)} className={`${base} ${error ? 'border-peligro' : 'border-borde'}`} {...props}>
          {opciones?.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
        </Control>
      )}
      {ayuda && !error && <p className="text-xs text-texto-suave">{ayuda}</p>}
      {error && <p className="text-xs text-peligro" role="alert">{error}</p>}
    </div>
  )
}
