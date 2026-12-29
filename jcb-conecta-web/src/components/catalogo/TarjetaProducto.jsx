import { ArrowRight, Heart, Play, Star } from 'lucide-react'
import { duracion, monto } from '../../utils/formato'
import ImagenProducto from '../vida/ImagenProducto'
import Insignia from '../common/Insignia'

/**
 * Tarjeta de producto para el catálogo del comprador y para las galerías del fabricante y de JCB.
 * alFavorito solo para compradores. estado: muestra la insignia. acciones: botones al pie. fabricante puede venir como objeto o texto.
 */
export default function TarjetaProducto({ producto: p, alAbrir, alFavorito, conEstado = false, acciones, indice = 0 }) {
  const fabricante = p.fabricante?.razon_social ?? p.fabricante
  return (
    <article className="producto entra flex flex-col overflow-hidden rounded-xl border border-borde bg-superficie" style={{ '--i': indice }}>
      <div className="relative aspect-[4/3] overflow-hidden bg-superficie-alt">
        <button type="button" onClick={() => alAbrir(p.id)} className="size-full" aria-label={`Ver ${p.nombre}`}>
          <ImagenProducto src={p.imagen} nombre={p.nombre} categoria={p.categoria} className="producto-foto size-full" />
          <span className="producto-accion absolute inset-x-3 bottom-3 hidden items-center justify-center gap-2 rounded-control bg-primario/92 py-2 text-sm font-medium text-primario-texto sm:flex">
            {alFavorito ? 'Ver y cotizar' : 'Abrir producto'}<ArrowRight className="size-4 text-acento" aria-hidden />
          </span>
        </button>
        <span className="pointer-events-none absolute left-2 top-2 flex flex-wrap gap-1">
          {p.publicidad && <Insignia tono="aviso">Publicidad</Insignia>}
          {conEstado && <Insignia>{p.estado}</Insignia>}
          {p.video_segundos > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-xs text-white"><Play className="size-3 fill-current" aria-hidden />{duracion(p.video_segundos).replace(' min', '')}</span>}
        </span>
        {alFavorito && (
          <button type="button" onClick={() => alFavorito(p.id)} aria-pressed={p.favorito} aria-label={p.favorito ? 'Quitar de favoritos' : 'Añadir a favoritos'}
            className="absolute right-2 top-2 rounded-full bg-superficie/95 p-2 shadow transition hover:scale-110 active:scale-90">
            <Heart key={String(p.favorito)} className={`size-4 ${p.favorito ? 'late fill-peligro text-peligro' : 'text-texto-suave'}`} />
          </button>
        )}
      </div>
      <button type="button" onClick={() => alAbrir(p.id)} className="flex flex-1 flex-col gap-1 p-3 text-left sm:p-4">
        <span className="line-clamp-2 font-medium leading-snug">{p.nombre}</span>
        <span className="break-words text-xs text-texto-suave">{[p.categoria, fabricante].filter(Boolean).join(' · ')}</span>
        <span className="mt-auto flex flex-wrap items-end justify-between gap-1 pt-2">
          <span className="cifra text-lg font-semibold">{monto(p.precio)}</span>
          {p.puntaje != null && <span className="inline-flex items-center gap-1 text-xs font-medium text-acento-fuerte" title="Qué tan afín es a lo que buscas y compras"><Star className="size-3.5 fill-current" aria-hidden />{p.puntaje} % para ti</span>}
        </span>
        <span className="text-xs text-texto-suave">por unidad, desde {p.pedido_minimo} u.</span>
        {conEstado && p.motivo_rechazo && <span className="mt-1 rounded-control bg-peligro-fondo px-2 py-1 text-xs text-peligro">Por corregir: {p.motivo_rechazo}</span>}
      </button>
      {acciones && <div className="flex items-center gap-1 border-t border-borde px-2 py-2 [&>button]:px-2 max-sm:flex-wrap">{acciones}</div>}
    </article>
  )
}
