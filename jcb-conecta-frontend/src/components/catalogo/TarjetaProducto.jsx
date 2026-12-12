import { Heart, ImageOff, Play, Star } from 'lucide-react'
import { duracion, monto } from '../../utils/formato'

/** Tarjeta de producto del catálogo. alFavorito solo para compradores. */
export default function TarjetaProducto({ producto: p, alAbrir, alFavorito }) {
  return (
    <article className="flex flex-col overflow-hidden rounded-tarjeta border border-borde bg-superficie">
      <div className="relative aspect-[4/3] bg-superficie-alt">
        <button type="button" onClick={() => alAbrir(p.id)} className="size-full" aria-label={`Ver ${p.nombre}`}>
          {p.imagen ? <img src={p.imagen} alt={p.nombre} className="size-full object-cover" loading="lazy" />
            : <span className="flex size-full items-center justify-center text-texto-suave"><ImageOff className="size-8" aria-hidden /></span>}
        </button>
        {p.publicidad && <span className="absolute left-2 top-2 rounded bg-aviso-fondo px-1.5 py-0.5 text-xs font-medium text-aviso">Publicidad</span>}
        {p.video_segundos > 0 && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 text-xs text-white">
            <Play className="size-3" aria-hidden />{duracion(p.video_segundos).replace(' min', '')}
          </span>
        )}
        {alFavorito && (
          <button type="button" onClick={() => alFavorito(p.id)} aria-pressed={p.favorito} aria-label={p.favorito ? 'Quitar de favoritos' : 'Añadir a favoritos'}
            className="absolute right-2 top-2 rounded-full bg-superficie/90 p-1.5 shadow">
            <Heart className={`size-4 ${p.favorito ? 'fill-peligro text-peligro' : 'text-texto-suave'}`} />
          </button>
        )}
      </div>
      <button type="button" onClick={() => alAbrir(p.id)} className="flex flex-1 flex-col gap-1 p-3 text-left">
        <span className="line-clamp-2 text-sm font-medium">{p.nombre}</span>
        <span className="text-xs text-texto-suave">{p.fabricante.razon_social}</span>
        <span className="mt-auto flex items-center justify-between pt-1">
          <span className="text-sm font-semibold">{monto(p.precio)} <span className="text-xs font-normal text-texto-suave">/ ud</span></span>
          {p.puntaje != null && <span className="inline-flex items-center gap-1 text-xs text-texto-suave" title="Puntaje de recomendación"><Star className="size-3" aria-hidden />{p.puntaje}%</span>}
        </span>
        <span className="text-xs text-texto-suave">Pedido mín. {p.pedido_minimo} uds</span>
      </button>
    </article>
  )
}
