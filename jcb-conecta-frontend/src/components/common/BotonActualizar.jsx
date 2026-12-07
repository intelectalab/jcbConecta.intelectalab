import { RefreshCw } from 'lucide-react'

/** Vuelve a consultar los datos de la pantalla. */
export default function BotonActualizar({ alActualizar, cargando }) {
  return (
    <button type="button" onClick={alActualizar} disabled={cargando} aria-label="Actualizar"
      title="Actualizar" className="inline-flex size-10 items-center justify-center rounded-control border border-borde bg-superficie text-texto-suave hover:bg-superficie-alt disabled:opacity-50">
      <RefreshCw className={`size-4 ${cargando ? 'animate-spin' : ''}`} aria-hidden />
    </button>
  )
}
