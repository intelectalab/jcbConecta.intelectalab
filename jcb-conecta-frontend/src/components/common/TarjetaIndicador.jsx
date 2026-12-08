/** Tarjeta de indicador (KPI). El valor siempre viene de la API: nunca un número fijo. */
export default function TarjetaIndicador({ etiqueta, valor, detalle, icono: Icono }) {
  return (
    <div className="min-w-0 rounded-tarjeta border border-borde bg-superficie p-3 sm:p-4">
      <div className="flex items-center justify-between text-sm text-texto-suave">
        <span className="truncate">{etiqueta}</span>
        {Icono && <Icono className="size-4" aria-hidden />}
      </div>
      <div className="cifra mt-2 break-words text-lg font-semibold sm:text-2xl">{valor}</div>
      {detalle && <div className="mt-1 text-xs text-texto-suave">{detalle}</div>}
    </div>
  )
}
