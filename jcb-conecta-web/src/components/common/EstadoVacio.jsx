import Carrete from '../vida/Ilustracion'

/** Lista sin datos. accion: botón con el siguiente paso. */
export default function EstadoVacio({ mensaje = 'No hay registros.', detalle, icono: Icono, accion }) {
  return (
    <div className="entra flex flex-col items-center justify-center gap-2 px-4 py-8 text-center">
      {Icono ? <Icono className="size-8 text-texto-suave" aria-hidden /> : <Carrete className="h-20" />}
      <p className="max-w-sm text-sm font-medium">{mensaje}</p>
      {detalle && <p className="max-w-sm text-xs text-texto-suave">{detalle}</p>}
      {accion && <div className="mt-2">{accion}</div>}
    </div>
  )
}
