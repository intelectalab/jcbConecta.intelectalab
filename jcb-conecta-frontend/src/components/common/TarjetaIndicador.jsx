/**
 * Tarjeta de indicador (KPI). El valor siempre viene de la API o de la lista filtrada: nunca un número fijo.
 * Con alSeleccionar es una tarjeta dinámica: al pulsarla filtra la lista (activa = filtro aplicado) y se vuelve a pulsar para quitarlo.
 * pista: texto al pasar el ratón cuando la tarjeta hace otra cosa (por ejemplo, abrir otra pantalla).
 */
export default function TarjetaIndicador({ etiqueta, valor, detalle, icono: Icono, activa = false, alSeleccionar, pista }) {
  const contenido = (
    <>
      <div className="flex items-center justify-between text-sm text-texto-suave">
        <span className="truncate">{etiqueta}</span>
        {Icono && <Icono className={`size-4 ${activa ? 'text-acento-fuerte' : ''}`} aria-hidden />}
      </div>
      <div className="cifra mt-2 break-words text-lg font-semibold sm:text-2xl">{valor}</div>
      {detalle && <div className="mt-1 text-xs text-texto-suave">{detalle}</div>}
    </>
  )
  const base = 'min-w-0 rounded-tarjeta border bg-superficie p-3 text-left sm:p-4'
  if (!alSeleccionar) return <div className={`${base} border-borde`}>{contenido}</div>
  return (
    <button type="button" onClick={alSeleccionar} aria-pressed={activa} title={pista ?? (activa ? 'Quitar este filtro' : 'Ver solo estos')}
      className={`${base} transition-colors ${activa ? 'border-acento ring-1 ring-acento' : 'border-borde hover:border-primario/40 hover:bg-superficie-alt/50'}`}>
      {contenido}
    </button>
  )
}
