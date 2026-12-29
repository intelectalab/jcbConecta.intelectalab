import { ArrowRight, Ban, FileDown } from 'lucide-react'
import { COTIZACION } from '../../utils/estados'
import { fecha, monto } from '../../utils/formato'
import { resumenCotizacion } from '../../utils/ayudaCotizacion'
import { turnoCotizacion } from '../../utils/turnos'
import Insignia from '../common/Insignia'
import { NombreEmpresa, NombreOrden, NombreProducto } from '../vida/Enlaces'
import ImagenProducto from '../vida/ImagenProducto'

/** Se puede anular mientras no sea orden (D-25). */
const anulable = (q) => (q.estado === COTIZACION.SOLICITADA || q.estado === COTIZACION.RESPONDIDA) && !q.orden
const ICONO = 'grid size-10 shrink-0 place-items-center rounded-control border transition active:scale-95'
const ACCION = { comprador: 'Revisar y decidir', fabricante: 'Responder' }

/** Cotización en tarjeta: quién tiene el turno, qué conviene saber y el siguiente paso. rol: quien mira. */
export default function TarjetaCotizacion({ q, rol, alAbrir, alPdf, alAnular, indice }) {
  const turno = turnoCotizacion(q)
  const mio = turno?.rol === rol
  const otra = rol === 'comprador' ? 'fabricante' : 'comprador'
  return (
    <article style={{ '--i': indice }} className={`producto entra flex min-w-0 flex-col rounded-xl border bg-superficie p-4 ${mio ? 'border-acento' : 'border-borde'}`}>
      <div className="flex gap-3">
        <button type="button" onClick={() => alAbrir(q.id)} className="size-16 shrink-0 overflow-hidden rounded-control" aria-label={`Abrir ${q.codigo}`}><ImagenProducto src={q.imagen} nombre={q.producto} className="producto-foto size-full" /></button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2"><button type="button" onClick={() => alAbrir(q.id)} className="nombre-vivo whitespace-nowrap text-sm font-semibold">{q.codigo}</button><Insignia>{q.estado}</Insignia></div>
          <NombreProducto id={q.producto_id} className="mt-1 line-clamp-1 font-medium">{q.producto}</NombreProducto>
          <div className="text-xs text-texto-suave"><NombreEmpresa tipo={otra} id={q[`${otra}_id`]}>{q[otra]}</NombreEmpresa>{rol === 'jcb' && <> con <NombreEmpresa tipo="fabricante" id={q.fabricante_id}>{q.fabricante}</NombreEmpresa></>}</div>
        </div>
      </div>
      <div className="mt-3 flex items-end justify-between gap-3 border-t border-borde pt-3">
        <div><div className="cifra text-xl font-semibold">{q.precio != null ? monto(q.total) : 'Sin precio aún'}</div><div className="text-xs text-texto-suave">{q.cantidad.toLocaleString('es-PE')} u.{q.precio != null ? ` a ${monto(q.precio)}` : ''}{q.solicita_muestra ? ' · con muestra' : ''}</div></div>
        <div className="shrink-0 text-right text-xs text-texto-suave">{fecha(q.fecha)}{q.orden && <div>Orden <NombreOrden id={q.orden_id}>{q.orden}</NombreOrden></div>}</div>
      </div>
      <p className="mt-2 flex-1 text-sm">{resumenCotizacion(q, rol)}</p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => alAbrir(q.id)} className={`inline-flex min-w-0 flex-1 items-center justify-center gap-2 rounded-control py-2 text-sm font-medium transition active:scale-[.98] ${mio ? 'bg-primario text-primario-texto hover:bg-primario-hover' : 'bg-primario/8 text-primario hover:bg-primario/15'}`}>
          {mio ? ACCION[rol] ?? 'Atender' : q.estado === COTIZACION.ACEPTADA ? 'Ver el acuerdo' : 'Ver detalle'}<ArrowRight className="size-4" aria-hidden />
        </button>
        {alPdf && q.precio != null && <button type="button" title="Descargar en PDF" aria-label={`Descargar ${q.codigo} en PDF`} onClick={() => alPdf(q)} className={`${ICONO} border-primario/15 bg-primario/8 text-primario hover:bg-primario/15`}><FileDown className="size-4" aria-hidden /></button>}
        {alAnular && anulable(q) && <button type="button" title="Anular" aria-label={`Anular ${q.codigo}`} onClick={() => alAnular(q)} className={`${ICONO} border-peligro/20 bg-peligro/8 text-peligro hover:bg-peligro/15`}><Ban className="size-4" aria-hidden /></button>}
      </div>
    </article>
  )
}
