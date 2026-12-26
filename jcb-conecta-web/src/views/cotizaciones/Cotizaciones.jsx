import { CheckCircle2, Clock, Download, MessageSquareReply, XCircle } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import DetalleCotizacion from '../../components/cotizaciones/DetalleCotizacion'
import ModalAnular from '../../components/cotizaciones/ModalAnular'
import TablaCotizaciones from '../../components/cotizaciones/TablaCotizaciones'
import { useCotizacionesJcb } from '../../hooks/useCotizaciones'
import { exportarExcel } from '../../utils/exportarExcel'

/* Filtros y tarjetas dinámicas: los aplica y los cuenta la API. */
const LISTA = {
  filtros: [
    { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados' },
    { clave: 'comprador', etiqueta: 'Comprador', todos: 'Todos los compradores' },
    { clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes' },
  ],
  tarjetas: ['por_responder', 'por_aceptar', 'aceptadas', 'cerradas'],
}

/** Cotizaciones (JCB): seguimiento del motor comercial. */
export default function Cotizaciones() {
  const cot = useCotizacionesJcb(LISTA)
  const [anulando, setAnulando] = useState(null)
  const [exportando, setExportando] = useState(false)
  const { f } = cot.lista
  const tarjeta = (clave) => ({ valor: cot.lista.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })
  const exportar = async () => {
    setExportando(true)
    try { await aExcel((await cot.lista.exportar()).cotizaciones) } catch { toast.error('No se pudo exportar.') }
    setExportando(false)
  }
  const aExcel = (filas) => exportarExcel('cotizaciones-jcb-conecta', 'Cotizaciones', [
    { titulo: 'N.º', valor: (q) => q.codigo }, { titulo: 'Fecha', valor: (q) => new Date(q.fecha) },
    { titulo: 'Comprador', valor: (q) => q.comprador, ancho: 28 }, { titulo: 'Fabricante', valor: (q) => q.fabricante, ancho: 28 },
    { titulo: 'Producto', valor: (q) => q.producto, ancho: 28 }, { titulo: 'Cantidad', valor: (q) => q.cantidad },
    { titulo: 'Precio US$ (sin impuesto)', valor: (q) => q.precio }, { titulo: 'Total US$', valor: (q) => q.total },
    { titulo: 'Plazo (días)', valor: (q) => q.plazo_dias }, { titulo: 'Estado', valor: (q) => q.estado }, { titulo: 'Orden', valor: (q) => q.orden },
  ], filas)

  return (
    <div>
      <EncabezadoPagina titulo="Cotizaciones" descripcion="Seguimiento del motor comercial: cotización, aceptación y orden con la modalidad A o B bloqueada."
        acciones={<><BotonActualizar alActualizar={cot.lista.recargar} cargando={cot.lista.cargando} /><Boton variante="secundario" icono={Download} cargando={exportando} disabled={!f.coincidencias} onClick={exportar}>Exportar Excel</Boton></>} />
      {cot.lista.error ? <MensajeError mensaje={cot.lista.error} alReintentar={cot.lista.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Por responder" icono={Clock} detalle="El fabricante aún no cotiza" {...tarjeta('por_responder')} />
            <TarjetaIndicador etiqueta="Por aceptar" icono={MessageSquareReply} detalle="Respondidas, esperan al comprador" {...tarjeta('por_aceptar')} />
            <TarjetaIndicador etiqueta="Aceptadas" icono={CheckCircle2} detalle="Ya son una orden" {...tarjeta('aceptadas')} />
            <TarjetaIndicador etiqueta="Rechazadas, vencidas o anuladas" icono={XCircle} detalle="Sin orden" {...tarjeta('cerradas')} />
          </div>
          <BarraFiltros f={f} placeholder="Buscar cotización, empresa u orden" />
          <TablaCotizaciones filas={cot.lista.datos?.cotizaciones} cargando={cot.lista.cargando} paginacion={cot.lista.paginacion} alCambiarPagina={cot.lista.irAPagina} ver="jcb" alAbrir={cot.abrir} alPdf={cot.pdf}
            alAnular={cot.puedeAnular ? setAnulando : undefined}
            vacio={f.activos ? 'Ninguna cotización coincide con los filtros.' : 'Sin cotizaciones.'} />
        </>
      )}
      <DetalleCotizacion cot={cot} />
      <ModalAnular cotizacion={anulando} alCerrar={() => setAnulando(null)} alAnular={cot.anular} />
    </div>
  )
}
