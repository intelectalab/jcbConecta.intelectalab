import { Check } from 'lucide-react'
import { duracion } from '../../utils/formato'

/** Beneficios de un plan, con los textos del prototipo. */
function beneficiosPlan(p) {
  if (p.tipo === 'comprador') {
    return [p.descripcion, `Recomendaciones ${String(p.recomendaciones ?? '').toLowerCase()}`, 'Chat protegido y TRADE PROTECT']
  }
  return [
    p.limite_productos ? `Hasta ${p.limite_productos} productos` : 'Productos sin límite',
    `Video de hasta ${duracion(p.video_max_segundos)}`,
    `Recomendación nivel ${p.nivel_recomendacion}/3`,
  ]
}

export default function BeneficiosPlan({ plan }) {
  return (
    <ul className="flex flex-col gap-1 text-sm">
      {beneficiosPlan(plan).filter(Boolean).map((b) => <li key={b} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-exito" aria-hidden />{b}</li>)}
    </ul>
  )
}
