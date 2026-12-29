/** Elección de un toque con icono. opciones: [{ valor, titulo?, detalle?, icono, motivo? }]; con motivo no se puede elegir y dice por qué. */
export default function Opciones({ opciones, valor, alElegir, leyenda, columnas = 'sm:grid-cols-3', centrado = false }) {
  return (
    <fieldset>
      {leyenda && <legend className="mb-2 text-sm font-medium">{leyenda}</legend>}
      <div className={`grid gap-2 ${centrado ? 'grid-cols-2' : 'grid-cols-1'} ${columnas}`}>
        {opciones.map(({ valor: v, titulo = v, detalle, icono: Icono, motivo }) => (
          <button key={v} type="button" aria-pressed={valor === v} disabled={Boolean(motivo)} onClick={() => alElegir(v)}
            className={`flex gap-3 rounded-tarjeta border p-3 text-sm transition enabled:hover:border-acento enabled:active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-60 ${centrado ? 'flex-col items-center text-center' : 'items-center text-left sm:flex-col sm:items-start'} ${valor === v ? 'border-acento bg-acento/10 ring-1 ring-acento' : 'border-borde bg-superficie'}`}>
            {Icono && <Icono className="size-6 shrink-0 text-acento-fuerte" aria-hidden />}
            <span className="min-w-0"><b className={`block ${centrado ? 'font-medium' : ''}`}>{titulo}</b>{(motivo ?? detalle) && <span className="text-xs text-texto-suave">{motivo ?? detalle}</span>}</span>
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** Frases de un toque para llenar un campo. enFila: en el celular, en una sola línea que se desliza. */
export function Frases({ frases, alElegir, className = '', enFila = false }) {
  return (
    <div className={`flex gap-1.5 ${enFila ? 'max-sm:overflow-x-auto max-sm:pb-1 sm:flex-wrap' : 'flex-wrap'} ${className}`}>
      {frases.map((t) => <button key={t} type="button" onClick={() => alElegir(t)} className={`rounded-full border border-borde bg-superficie px-3 py-1 text-sm transition hover:border-acento ${enFila ? 'max-sm:shrink-0' : ''}`}>{t}</button>)}
    </div>
  )
}
