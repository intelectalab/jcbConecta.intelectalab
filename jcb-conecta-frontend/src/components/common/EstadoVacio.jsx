import { Inbox } from 'lucide-react'

export default function EstadoVacio({ mensaje = 'No hay registros.', detalle, icono: Icono = Inbox }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-texto-suave">
      <Icono className="size-8" aria-hidden />
      <p className="text-sm">{mensaje}</p>
      {detalle && <p className="text-xs">{detalle}</p>}
    </div>
  )
}
