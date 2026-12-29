import { ArrowRight } from 'lucide-react'
import { COTIZACION } from '../../utils/estados'
import { monto } from '../../utils/formato'
import { resumenCotizacion } from '../../utils/ayudaCotizacion'
import { turnoCotizacion } from '../../utils/turnos'
import Insignia from '../common/Insignia'
import { NombreEmpresa, NombreProducto } from '../vida/Enlaces'
import ImagenProducto from '../vida/ImagenProducto'

const ACCION = { comprador: 'Revisar y decidir', fabricante: 'Responder' }

/** Cotización en tarjeta: quién tiene el turno, qué conviene saber y el siguiente paso. rol: quien mira. */
export default function TarjetaCotizacion({ q, rol, alAbrir, indice }) {
  const turno = turnoCotizacion(q)
  const mio = turno?.rol === rol
  const otra = rol === 'comprador' ? 'fabricante' : 'comprador'
  return (
    <article style={{ '--i': indice }} className={`producto entra flex flex-col rounded-xl border bg-superficie p-4 ${mio ? 'border-acento' : 'border-borde'}`}>
      <div className="flex gap-3">
        <button type="button" onClick={() => alAbrir(q.id)} className="size-16 shrink-0 overflow-hidden rounded-control" aria-label={`Abrir ${q.codigo}`}><ImagenProducto src={q.imagen} nombre={q.producto} className="producto-foto size-full" /></button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2"><button type="button" onClick={() => alAbrir(q.id)} className="nombre-vivo text-sm font-semibold">{q.codigo}</button><Insignia>{q.estado}</Insignia></div>
          <NombreProducto id={q.producto_id} className="mt-1 line-clamp-1 font-medium">{q.producto}</NombreProducto>
          <div className="truncate text-xs text-texto-suave"><NombreEmpresa tipo={otra} id={q[`${otra}_id`]}>{q[otra]}</NombreEmpresa>{rol === 'jcb' && <> con <NombreEmpresa tipo="fabricante" id={q.fabricante_id}>{q.fabricante}</NombreEmpresa></>}</div>
        </div>
      </div>
      <div className="mt-3 flex items-end justify-between gap-3 border-t border-borde pt-3">
        <div><div className="cifra text-xl font-semibold">{q.precio != null ? monto(q.total) : 'Sin precio aún'}</div><div className="text-xs text-texto-suave">{q.cantidad.toLocaleString('es-PE')} u.{q.precio != null ? ` a ${monto(q.precio)}` : ''}{q.solicita_muestra ? ' · con muestra' : ''}</div></div>
      </div>
      <p className="mt-2 flex-1 text-sm">{resumenCotizacion(q, rol)}</p>
      <button type="button" onClick={() => alAbrir(q.id)} className={`mt-3 inline-flex items-center justify-center gap-2 rounded-control py-2 text-sm font-medium transition active:scale-[.98] ${mio ? 'bg-primario text-primario-texto hover:bg-primario-hover' : 'bg-primario/8 text-primario hover:bg-primario/15'}`}>
        {mio ? ACCION[rol] ?? 'Atender' : q.estado === COTIZACION.ACEPTADA ? 'Ver el acuerdo' : 'Ver detalle'}<ArrowRight className="size-4" aria-hidden />
      </button>
    </article>
  )
}
