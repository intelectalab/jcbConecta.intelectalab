import Insignia from '../common/Insignia'
import { REFERIDO } from '../../utils/estados'

const PASOS = ['Invitado', 'Registrado', 'En evaluación', 'Calificado']

/** Avance del referido: 4 pasos hasta Calificado (o Rechazado). */
export default function AvanceReferido({ estado }) {
  if (estado === REFERIDO.RECHAZADO) return <Insignia>Rechazado</Insignia>
  const i = PASOS.indexOf(estado)
  return (
    <div className="flex items-center gap-1" title={estado}>
      {PASOS.map((p, k) => <span key={p} className={`h-1.5 w-5 rounded-full ${k <= i ? (i === 3 ? 'bg-exito' : 'bg-aviso') : 'bg-borde'}`} />)}
      <span className="ml-1.5 text-xs text-texto-suave">{estado}</span>
    </div>
  )
}
