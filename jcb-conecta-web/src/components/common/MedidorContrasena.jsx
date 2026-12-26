import { puntajeContrasena } from '../../utils/contrasena'

const ETIQUETAS = ['Muy débil', 'Débil', 'Aceptable', 'Buena', 'Fuerte']

export default function MedidorContrasena({ valor }) {
  const p = puntajeContrasena(valor)
  const color = p < 2 ? 'bg-peligro' : p < 4 ? 'bg-aviso' : 'bg-exito'
  return (
    <div className="flex items-center gap-2" aria-live="polite">
      <div className="h-1.5 flex-1 rounded-full bg-borde"><div className={`h-1.5 rounded-full ${color}`} style={{ width: `${p * 25}%` }} /></div>
      <span className="w-20 text-right text-xs text-texto-suave">{ETIQUETAS[p]}</span>
    </div>
  )
}
