/** Interruptor accesible (checkbox con rol switch). */
export default function Interruptor({ activo, alCambiar, etiqueta, deshabilitado = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      disabled={deshabilitado}
      onClick={() => alCambiar(!activo)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-50 ${activo ? 'bg-primario' : 'bg-borde'}`}
    >
      <span className={`inline-block size-5 rounded-full bg-white shadow transition ${activo ? 'translate-x-5' : 'translate-x-0.5'}`} />
    </button>
  )
}
