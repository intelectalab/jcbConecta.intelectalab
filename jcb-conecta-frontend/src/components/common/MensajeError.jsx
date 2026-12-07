import { AlertTriangle } from 'lucide-react'
import Boton from './Boton'

export default function MensajeError({ mensaje, alReintentar }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-tarjeta border border-peligro/30 bg-peligro-fondo p-6 text-center text-peligro" role="alert">
      <AlertTriangle className="size-6" aria-hidden />
      <p className="text-sm">{mensaje}</p>
      {alReintentar && <Boton variante="secundario" tamano="sm" onClick={alReintentar}>Reintentar</Boton>}
    </div>
  )
}
