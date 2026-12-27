import { SlidersHorizontal, Sparkles } from 'lucide-react'

const OPCIONES = [{ clave: 'simple', etiqueta: 'Simple', icono: Sparkles }, { clave: 'avanzada', etiqueta: 'Avanzada', icono: SlidersHorizontal }]

/** Cambia entre la configuración simple y la avanzada (ver useModo). */
export default function SelectorModo({ modo, alCambiar, className = '' }) {
  return (
    <div role="group" aria-label="Nivel de detalle" className={`inline-flex rounded-control border border-borde bg-superficie p-0.5 ${className}`}>
      {OPCIONES.map(({ clave, etiqueta, icono: Icono }) => (
        <button key={clave} type="button" aria-pressed={modo === clave} onClick={() => alCambiar(clave)}
          className={`inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-control px-3 text-sm ${modo === clave ? 'bg-primario font-medium text-primario-texto' : 'text-texto-suave hover:bg-superficie-alt hover:text-texto'}`}>
          <Icono className="size-4" aria-hidden />{etiqueta}
        </button>
      ))}
    </div>
  )
}
