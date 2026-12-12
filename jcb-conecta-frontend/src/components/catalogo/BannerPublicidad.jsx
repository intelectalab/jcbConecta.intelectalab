import { ImageOff } from 'lucide-react'

/**
 * Marcas con publicidad vigente (F2-5, D-13): banner del catálogo (hasta 3) o destacado de la categoría (1).
 * Siempre con la etiqueta «Publicidad», separadas de las recomendaciones.
 */
export default function BannerPublicidad({ marcas, titulo, alVer }) {
  if (!marcas?.length) return null
  return (
    <section aria-label={titulo} className="mb-4">
      <div className={`grid gap-3 ${marcas.length > 1 ? 'md:grid-cols-3' : ''}`}>
        {marcas.map((m) => (
          <button key={m.id} type="button" onClick={() => alVer(m.id)}
            className="flex items-center gap-3 rounded-tarjeta border border-borde bg-superficie p-3 text-left hover:border-primario">
            <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-control bg-superficie-alt">
              {m.imagen ? <img src={m.imagen} alt="" className="size-full object-cover" loading="lazy" /> : <ImageOff className="size-6 text-texto-suave" aria-hidden />}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="w-fit rounded bg-aviso-fondo px-1.5 py-0.5 text-xs font-medium text-aviso">Publicidad</span>
              <span className="truncate font-medium">{m.razon_social}</span>
              <span className="truncate text-xs text-texto-suave">{[m.rubro, m.ciudad].filter(Boolean).join(' · ')} · {m.productos === 1 ? '1 producto' : `${m.productos} productos`}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
