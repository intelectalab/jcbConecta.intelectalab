import { Ban, Eye, FileDown, LayoutGrid, Table2 } from 'lucide-react'
import { useState } from 'react'
import { COTIZACION } from '../../utils/estados'
import { fecha, monto } from '../../utils/formato'
import Insignia from '../common/Insignia'
import EstadoVacio from '../common/EstadoVacio'
import Tabla from '../common/Tabla'
import { Esqueleto } from '../common/Cargando'
import Paginacion from '../common/Paginacion'
import { NombreEmpresa, NombreOrden, NombreProducto } from '../vida/Enlaces'
import ImagenProducto from '../vida/ImagenProducto'
import TarjetaCotizacion from './TarjetaCotizacion'

/** Se puede anular mientras no sea orden (D-25). */
const anulable = (q) => (q.estado === COTIZACION.SOLICITADA || q.estado === COTIZACION.RESPONDIDA) && !q.orden

function BotonIcono({ titulo, icono: Icono, peligro, onClick }) {
  return (
    <button type="button" title={titulo} aria-label={titulo} onClick={onClick}
      className={`inline-flex size-8 items-center justify-center rounded-control border transition ${peligro
        ? 'border-peligro/20 bg-peligro/8 text-peligro hover:bg-peligro/15'
        : 'border-primario/15 bg-primario/8 text-primario hover:bg-primario/15'}`}>
      <Icono className="size-4" aria-hidden />
    </button>
  )
}

/** Cambia entre tarjetas y tabla. */
export function VistaLista({ modo, alCambiar }) {
  return (
    <div className="mb-3 flex w-fit rounded-control border border-borde bg-superficie p-0.5" role="group" aria-label="Vista">
      {[['tarjetas', 'Tarjetas', LayoutGrid], ['tabla', 'Tabla', Table2]].map(([clave, etiqueta, Icono]) => (
        <button key={clave} type="button" aria-pressed={modo === clave} onClick={() => alCambiar(clave)} className={`inline-flex items-center gap-1.5 rounded-control px-3 py-1 text-sm transition ${modo === clave ? 'bg-primario text-primario-texto' : 'text-texto-suave hover:text-texto'}`}><Icono className="size-4" aria-hidden />{etiqueta}</button>
      ))}
    </div>
  )
}

/**
 * Lista de cotizaciones, en tarjetas o en tabla. ver: 'jcb' | 'comprador' | 'fabricante' (oculta la columna de la propia empresa).
 * E44: la fila entera abre el detalle y la columna Acciones tiene Ver, PDF (si ya tiene precio) y, para JCB con
 * nivel «Aprobar», Anular (alAnular).
 */
export default function TablaCotizaciones({ filas, cargando, ver, alAbrir, alPdf, alAnular, vacio, paginacion, alCambiarPagina }) {
  const [modo, setModo] = useState(ver === 'jcb' ? 'tabla' : 'tarjetas')
  const columnas = [
    { clave: 'n', titulo: 'N.º', render: (q) => <><b className="text-primario underline-offset-2 hover:underline">{q.codigo}</b><div className="text-xs text-texto-suave">{fecha(q.fecha)}</div></> },
    ...(ver !== 'comprador' ? [{ clave: 'comprador', titulo: 'Comprador', render: (q) => <><NombreEmpresa tipo="comprador" id={q.comprador_id}>{q.comprador}</NombreEmpresa><div className="text-xs text-texto-suave">{q.ciudad}</div></> }] : []),
    ...(ver !== 'fabricante' ? [{ clave: 'fabricante', titulo: 'Fabricante', render: (q) => <NombreEmpresa tipo="fabricante" id={q.fabricante_id}>{q.fabricante}</NombreEmpresa> }] : []),
    {
      clave: 'producto', titulo: 'Producto', render: (q) => (
        <div className="flex items-center gap-2">
          <ImagenProducto src={q.imagen} nombre={q.producto} alt="" className="size-10 shrink-0 rounded-control" />
          <span><NombreProducto id={q.producto_id}>{q.producto}</NombreProducto>{q.solicita_muestra && <span className="block"><Insignia tono="neutro">Con muestra</Insignia></span>}</span>
        </div>
      ),
    },
    { clave: 'cantidad', titulo: 'Cant.' },
    { clave: 'precio', titulo: 'Precio ofertado', render: (q) => (q.precio != null ? <>{monto(q.precio)}<div className="text-xs text-texto-suave">{q.plazo_dias} días</div></> : '—') },
    { clave: 'estado', titulo: 'Estado', render: (q) => <><Insignia>{q.estado}</Insignia>{q.contraoferta_pendiente && <div className="mt-1 text-xs text-aviso">Contraoferta pendiente</div>}{q.orden && <div className="mt-1 text-xs">Orden <NombreOrden id={q.orden_id}>{q.orden}</NombreOrden></div>}</> },
    {
      clave: 'acciones', titulo: 'Acciones', className: 'w-px whitespace-nowrap text-right', render: (q) => (
        // Los botones no abren la fila: cada uno hace lo suyo.
        <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <BotonIcono titulo={`Ver ${q.codigo}`} icono={Eye} onClick={() => alAbrir(q.id)} />
          {alPdf && q.precio != null && <BotonIcono titulo={`Descargar ${q.codigo} en PDF`} icono={FileDown} onClick={() => alPdf(q)} />}
          {alAnular && anulable(q) && <BotonIcono titulo={`Anular ${q.codigo}`} icono={Ban} peligro onClick={() => alAnular(q)} />}
        </div>
      ),
    },
  ]
  return (
    <>
      <VistaLista modo={modo} alCambiar={setModo} />
      {modo === 'tabla' ? <Tabla columnas={columnas} filas={filas} cargando={cargando} vacio={vacio} paginacion={paginacion} alCambiarPagina={alCambiarPagina} alFila={(q) => alAbrir(q.id)} />
        : cargando && !filas?.length ? <Esqueleto tarjetas /> : !filas?.length ? <EstadoVacio mensaje={vacio} /> : (
          <>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{filas.map((q, i) => <TarjetaCotizacion key={q.id} q={q} rol={ver} indice={i} alAbrir={alAbrir} />)}</div>
            <Paginacion paginacion={paginacion} alCambiar={alCambiarPagina} />
          </>
        )}
    </>
  )
}
