import { ArrowRight } from 'lucide-react'
import ImagenProducto from './ImagenProducto'

/** Cuadrículas de tarjetas: cuatro por fila en pantallas anchas, o tres si llevan pasos o barras. En el celular, una. */
export const GRILLA = 'grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 lg:gap-4 xl:grid-cols-4'
export const GRILLA_ANCHA = 'grid grid-cols-1 gap-3 md:grid-cols-2 lg:gap-4 xl:grid-cols-3'

/** Portada de lo que no es una prenda: un icono grande sobre el color de su rol, con su hilo. */
function PortadaIcono({ icono: Icono, rol = 'jcb' }) {
  return (
    <span className={`rol-${rol} relative grid size-full place-items-center overflow-hidden bg-(--rol-fondo) text-(--rol)`}>
      <span className="hilo absolute inset-x-0 bottom-5 opacity-25" aria-hidden />
      <span className="producto-foto relative grid size-16 place-items-center rounded-full bg-superficie shadow-sm"><Icono className="size-8" strokeWidth={1.6} aria-hidden /></span>
    </span>
  )
}

/**
 * Tarjeta grande de toda la plataforma (D-61), para entenderla sin conocer el sistema: imagen arriba con su estado encima, nombre, el dato
 * principal en grande, una frase simple y botones con texto.
 * portada: { imagen, nombre, categoria } de un producto, o { icono, rol }. insignias: sobre la imagen, a la izquierda. aviso: a la derecha,
 * por ejemplo «Te toca». titulo, sub, cifra, detalle: del más visible al menos. frase: qué pasa ahora. pie: códigos y empresas, en letra
 * chica. acciones: botones.
 */
export default function TarjetaVisual({ portada, insignias, aviso, titulo, sub, cifra, detalle, frase, pie, children, acciones, alAbrir, abrir = 'Abrir', destacada = false, indice = 0 }) {
  const foto = portada.icono ? <PortadaIcono {...portada} /> : <ImagenProducto src={portada.imagen} nombre={portada.nombre} categoria={portada.categoria} className="producto-foto size-full" />
  return (
    <article style={{ '--i': indice }} className={`producto entra flex h-full min-w-0 flex-col overflow-hidden rounded-xl border bg-superficie ${destacada ? 'border-acento ring-1 ring-acento/50' : 'border-borde'}`}>
      <div className={`relative overflow-hidden bg-superficie-alt ${portada.icono ? 'h-28' : 'aspect-[16/10]'}`}>
        {alAbrir ? (
          <button type="button" onClick={alAbrir} className="block size-full" aria-label={`${abrir}${portada.nombre ? `: ${portada.nombre}` : ''}`}>
            {foto}
            <span className="producto-accion absolute inset-x-3 bottom-3 hidden items-center justify-center gap-2 rounded-control bg-primario/92 py-2 text-sm font-medium text-primario-texto sm:flex" aria-hidden>{abrir}<ArrowRight className="size-4 text-acento-primario" /></span>
          </button>
        ) : foto}
        {insignias && <span className="pointer-events-none absolute left-2 top-2 flex max-w-[70%] flex-wrap gap-1">{insignias}</span>}
        {aviso && <span className="pointer-events-none absolute right-2 top-2 rounded-full bg-acento px-2.5 py-0.5 text-xs font-semibold text-acento-texto shadow">{aviso}</span>}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4 text-sm">
        <div className="break-words text-base font-semibold leading-snug [&_.text-xs]:font-normal">{titulo}</div>
        {sub && <div className="text-texto-suave">{sub}</div>}
        {cifra != null && <div className="cifra mt-2 text-xl font-semibold">{cifra}</div>}
        {detalle && <div className="text-xs text-texto-suave">{detalle}</div>}
        {frase && <p className="mt-2 leading-snug">{frase}</p>}
        {children && <div className="mt-3 flex flex-col gap-3">{children}</div>}
        {pie && <div className="mt-3 flex flex-col gap-0.5 border-t border-borde pt-2 text-xs text-texto-suave">{pie}</div>}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2 border-t border-borde px-3 py-3 [&:not(:has(button,a,select,input))]:hidden">{acciones}</div>}
    </article>
  )
}
