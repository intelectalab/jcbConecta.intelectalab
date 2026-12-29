/** Espera de datos: el hilo corre mientras llegan. */
export default function Cargando({ texto = 'Cargando…' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-sm text-texto-suave" role="status">
      <span className="hilo hilo-corre w-28 text-acento" aria-hidden />{texto}
    </div>
  )
}

/** Silueta de una grilla de tarjetas o de una lista mientras carga. */
export function Esqueleto({ filas = 4, tarjetas = false }) {
  return (
    <div role="status" aria-label="Cargando" className={tarjetas ? 'grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4' : 'flex flex-col gap-2'}>
      {Array.from({ length: filas }, (_, i) => <div key={i} className={`esqueleto rounded-tarjeta ${tarjetas ? 'h-64' : 'h-14'}`} />)}
    </div>
  )
}
