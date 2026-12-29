import { ArrowRight } from 'lucide-react'
import { fecha, monto } from '../../utils/formato'
import { Esqueleto } from '../common/Cargando'
import EstadoVacio from '../common/EstadoVacio'
import Insignia from '../common/Insignia'
import Paginacion from '../common/Paginacion'
import { OrdenarPor } from '../common/Tabla'
import { NombreEmpresa, NombreProducto } from '../vida/Enlaces'
import ImagenProducto from '../vida/ImagenProducto'
import { BarraAvance, InsigniaRiesgo } from './Avance'

const ORDEN = [['codigo', 'Orden'], ['producto', 'Producto'], ['cantidad', 'Cantidad'], ['total', 'Monto'], ['avance', 'Avance'], ['entrega', 'Entrega prometida'], ['riesgo', 'Riesgo']]
  .map(([clave, titulo]) => ({ clave, titulo, ordenable: true }))

/** Órdenes en tarjetas, para los tres roles (D-60). parte: null (JCB) | 'comprador' | 'fabricante' (no repite la propia empresa). */
export default function ListaOrdenes({ o, parte, alAbrir }) {
  const filas = o.lista.datos?.ordenes
  if (!filas) return <Esqueleto tarjetas />
  if (!filas.length) return <EstadoVacio mensaje={o.f.activos ? 'Ninguna orden coincide con los filtros.' : 'Aún no hay órdenes.'} />
  return (
    <>
      <OrdenarPor columnas={ORDEN} orden={o.lista.orden} alOrdenar={o.lista.ordenar} />
      <div className={`grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3 ${o.lista.cargando ? 'opacity-70' : ''}`}>{filas.map((x, i) => <TarjetaOrden key={x.id} x={x} parte={parte} indice={i} alAbrir={() => alAbrir(x.id)} />)}</div>
      <Paginacion paginacion={o.lista.paginacion} alCambiar={o.lista.irAPagina} />
    </>
  )
}

function TarjetaOrden({ x, parte, indice, alAbrir }) {
  return (
    <article style={{ '--i': indice }} className="producto entra flex min-w-0 flex-col rounded-xl border border-borde bg-superficie p-4">
      <div className="flex gap-3">
        <button type="button" onClick={alAbrir} className="size-16 shrink-0 overflow-hidden rounded-control" aria-label={`Abrir ${x.codigo}`}><ImagenProducto src={x.imagen} nombre={x.producto} className="producto-foto size-full" /></button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2"><button type="button" onClick={alAbrir} className="nombre-vivo whitespace-nowrap text-sm font-semibold">{x.codigo}</button><InsigniaRiesgo riesgo={x.riesgo} /></div>
          <NombreProducto id={x.producto_id} className="mt-1 line-clamp-1 font-medium">{x.producto}</NombreProducto>
          <div className="text-xs text-texto-suave">
            {parte !== 'comprador' && <NombreEmpresa tipo="comprador" id={x.comprador_id}>{x.comprador}</NombreEmpresa>}{!parte && ' con '}{parte !== 'fabricante' && <NombreEmpresa tipo="fabricante" id={x.fabricante_id}>{x.fabricante}</NombreEmpresa>}
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-end justify-between gap-3 border-t border-borde pt-3">
        <div><div className="cifra text-xl font-semibold">{monto(x.total)}</div><div className="text-xs text-texto-suave">{x.cantidad.toLocaleString('es-PE')} unidades</div></div>
        <Insignia tono={x.modalidad === 'A' ? 'info' : 'aviso'}>Modalidad {x.modalidad}</Insignia>
      </div>
      <div className="mt-3 flex-1"><BarraAvance hito={x.hito} etapa={x.etapa} ancho="w-full" /></div>
      <p className="mt-2 text-xs text-texto-suave">Entrega prometida: <b className="text-texto">{fecha(x.entrega_prometida)}</b></p>
      <button type="button" onClick={alAbrir} className="mt-3 inline-flex items-center justify-center gap-2 rounded-control bg-primario/8 py-2 text-sm font-medium text-primario transition hover:bg-primario/15 active:scale-[.98]">Ver la orden<ArrowRight className="size-4" aria-hidden /></button>
    </article>
  )
}
