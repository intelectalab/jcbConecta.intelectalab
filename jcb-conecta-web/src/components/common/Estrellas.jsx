import { Star } from 'lucide-react'
import { useState } from 'react'

/** Calificación del fabricante (CalificacionService): promedio y número de opiniones. */
export function Calificacion({ datos, compacta = false }) {
  if (!datos?.promedio) return <span className="text-xs text-texto-suave">Sin calificaciones</span>
  return (
    <span className="inline-flex items-center gap-1 text-sm">
      <Star className="size-4 fill-aviso text-aviso" aria-hidden />
      <b>{datos.promedio.toLocaleString('es-PE', { minimumFractionDigits: 1 })}</b>
      {!compacta && <span className="text-xs text-texto-suave">({datos.opiniones} {datos.opiniones === 1 ? 'opinión' : 'opiniones'} · {datos.entregados} entregados)</span>}
    </span>
  )
}

/** Selector de 1 a 5 estrellas. Sin alCambiar, solo muestra el valor. */
export default function Estrellas({ valor, alCambiar, tamano = 'size-6' }) {
  const [encima, setEncima] = useState(0)
  const visto = encima || (valor ?? 0)
  return (
    <div className="flex gap-1" role={alCambiar ? 'radiogroup' : 'img'} aria-label={`${valor ?? 0} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const icono = <Star className={`${tamano} ${n <= visto ? 'fill-aviso text-aviso' : 'text-borde'}`} aria-hidden />
        return alCambiar ? (
          <button key={n} type="button" role="radio" aria-checked={valor === n} aria-label={`${n} ${n === 1 ? 'estrella' : 'estrellas'}`} onClick={() => alCambiar(n)} onMouseEnter={() => setEncima(n)} onMouseLeave={() => setEncima(0)} className="transition hover:scale-110 active:scale-95">{icono}</button>
        ) : <span key={n}>{icono}</span>
      })}
    </div>
  )
}
