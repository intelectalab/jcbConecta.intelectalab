import { ArrowUpRight } from 'lucide-react'
import { Link } from '@/navegacion'
import CifraViva from '../vida/CifraViva'
import useRutas from '../../hooks/useRutas'
import { claseTono } from '../../utils/tonoIcono'

/**
 * Tarjeta de indicador (KPI). El valor siempre viene de la API o de la lista filtrada: nunca un número fijo.
 * Con alSeleccionar es una tarjeta dinámica: al pulsarla filtra la lista (activa = filtro aplicado) y se vuelve a pulsar para quitarlo.
 * Con a (V8) es un enlace a la pantalla del detalle, ya filtrada si se indica su tarjeta; si el rol no tiene esa pantalla, queda fija.
 * tono: color del icono cuando depende del valor y no del icono (exito, aviso, peligro).
 * pista: texto al pasar el ratón cuando la tarjeta hace otra cosa (por ejemplo, abrir otra pantalla).
 */
export default function TarjetaIndicador({ etiqueta, valor, detalle, icono: Icono, activa = false, alSeleccionar, pista, a, tarjeta, tono }) {
  const puede = useRutas()
  const enlace = a && puede(a) ? a : null
  const abre = Boolean(enlace || (alSeleccionar && pista))
  const contenido = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0 pt-1 text-sm leading-tight text-texto-suave">{etiqueta}</span>
        {Icono && <span className={`grid size-8 shrink-0 place-items-center rounded-full transition group-hover:scale-110 sm:size-9 ${claseTono(Icono, valor, tono)}`}><Icono className="size-4 sm:size-5" aria-hidden /></span>}
      </div>
      <div className="cifra mt-1 break-words text-lg font-semibold sm:text-2xl"><CifraViva valor={valor} /></div>
      <div className="mt-auto flex items-end justify-between gap-2 pt-1">
        <span className="min-w-0 text-xs text-texto-suave">{detalle}</span>
        {abre && <ArrowUpRight className="size-4 shrink-0 text-texto-suave transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-acento-fuerte" aria-hidden />}
      </div>
    </>
  )
  const base = 'group flex min-w-0 flex-col rounded-tarjeta border bg-superficie p-3 text-left sm:p-4'
  const alPasar = 'transition duration-200 hover:-translate-y-0.5 hover:border-acento hover:shadow-lg active:translate-y-0'
  if (enlace) return <Link to={enlace} state={tarjeta ? { tarjeta } : undefined} title={pista ?? 'Ver el detalle'} className={`${base} border-borde ${alPasar}`}>{contenido}</Link>
  if (!alSeleccionar) return <div className={`${base} border-borde`} title={pista}>{contenido}</div>
  return (
    <button type="button" onClick={alSeleccionar} aria-pressed={activa} title={pista ?? (activa ? 'Quitar este filtro' : 'Ver solo estos')}
      className={`${base} ${alPasar} ${activa ? 'border-acento bg-acento/5 ring-1 ring-acento' : 'border-borde'}`}>
      {contenido}
    </button>
  )
}
