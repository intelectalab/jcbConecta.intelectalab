import { ArrowRight, Ban, FileDown } from 'lucide-react'
import { COTIZACION } from '../../utils/estados'
import { fecha, monto } from '../../utils/formato'
import { resumenCotizacion } from '../../utils/ayudaCotizacion'
import { turnoCotizacion } from '../../utils/turnos'
import Boton from '../common/Boton'
import Insignia from '../common/Insignia'
import { NombreEmpresa } from '../vida/Enlaces'
import TarjetaVisual from '../vida/TarjetaVisual'

/** Se puede anular mientras no sea orden (D-25). */
const anulable = (q) => (q.estado === COTIZACION.SOLICITADA || q.estado === COTIZACION.RESPONDIDA) && !q.orden
const ACCION = { comprador: 'Revisar y decidir', fabricante: 'Poner mi precio' }

/** Cotización en tarjeta: qué prenda, cuánto cuesta, qué pasa ahora y el siguiente paso. rol: quien mira. */
export default function TarjetaCotizacion({ q, rol, alAbrir, alPdf, alAnular, indice }) {
  const mio = turnoCotizacion(q)?.rol === rol
  const abrir = () => alAbrir(q.id)
  const texto = mio ? ACCION[rol] ?? 'Atender' : 'Ver detalle'
  return (
    <TarjetaVisual indice={indice} destacada={mio} portada={{ imagen: q.imagen, nombre: q.producto, categoria: q.categoria }} alAbrir={abrir} abrir="Abrir cotización"
      insignias={<Insignia>{q.estado}</Insignia>} aviso={mio ? 'Te toca' : null} titulo={q.producto} sub={`${q.cantidad.toLocaleString('es-PE')} unidades${q.solicita_muestra ? ' · con muestra' : ''}`}
      cifra={q.precio != null ? monto(q.total) : 'Sin precio aún'} detalle={q.precio != null ? `${monto(q.precio)} por unidad` : rol === 'fabricante' ? 'Falta que pongas tu precio' : 'Falta la respuesta del fabricante'} frase={resumenCotizacion(q, rol)}
      acciones={<>
        <Boton className="w-full" variante={mio ? 'primario' : 'secundario'} onClick={abrir}>{texto}<ArrowRight className="size-4" aria-hidden /></Boton>
        {alPdf && q.precio != null && <Boton tamano="sm" variante="fantasma" className="px-2" icono={FileDown} onClick={() => alPdf(q)} aria-label={`Descargar ${q.codigo} en PDF`}>PDF</Boton>}
        {alAnular && anulable(q) && <Boton tamano="sm" variante="fantasma" className="px-2 text-peligro" icono={Ban} onClick={() => alAnular(q)} aria-label={`Anular ${q.codigo}`}>Anular</Boton>}
      </>}>
      <div className="flex flex-col gap-0.5 border-t border-borde pt-2 text-xs text-texto-suave">
        {rol !== 'comprador' && <span>Compra: <NombreEmpresa tipo="comprador" id={q.comprador_id}>{q.comprador}</NombreEmpresa></span>}
        {rol !== 'fabricante' && <span>Fabrica: <NombreEmpresa tipo="fabricante" id={q.fabricante_id}>{q.fabricante}</NombreEmpresa></span>}
        <span>{q.codigo} · {fecha(q.fecha)}</span>
      </div>
    </TarjetaVisual>
  )
}
