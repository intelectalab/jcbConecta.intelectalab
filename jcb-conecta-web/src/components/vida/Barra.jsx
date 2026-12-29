import { monto } from '../../utils/formato'

/** Una cantidad repartida en tramos. partes: [{ nombre, valor, clase }] (clase: color de fondo). formato: cómo se escribe cada valor. */
export default function Barra({ total, partes, formato = monto }) {
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-superficie-alt" aria-hidden>
        {partes.map((p, i) => <span key={p.nombre} style={{ width: `${total > 0 ? Math.min(100, Math.max(0, (p.valor / total) * 100)) : 0}%`, '--i': i }} className={`crece transition-[width] duration-500 ${p.clase}`} />)}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-texto-suave">
        {partes.map((p) => <li key={p.nombre} className="inline-flex items-center gap-1.5"><span className={`size-2.5 shrink-0 rounded-full ${p.clase}`} aria-hidden />{p.nombre} <b className="text-texto">{formato(p.valor)}</b></li>)}
      </ul>
    </div>
  )
}
