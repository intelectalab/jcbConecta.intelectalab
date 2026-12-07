import { Download } from 'lucide-react'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import Pestanas from '../../components/common/Pestanas'
import DetalleCotizacion from '../../components/cotizaciones/DetalleCotizacion'
import TablaCotizaciones from '../../components/cotizaciones/TablaCotizaciones'
import useCotizaciones from '../../hooks/useCotizaciones'
import { exportarExcel } from '../../utils/exportarExcel'

/** Cotizaciones (JCB): seguimiento del motor comercial. */
export default function Cotizaciones() {
  const cot = useCotizaciones()
  const filas = cot.lista.datos?.cotizaciones ?? []
  const exportar = () => exportarExcel('cotizaciones-jcb-conecta', 'Cotizaciones', [
    { titulo: 'N.º', valor: (q) => q.codigo }, { titulo: 'Fecha', valor: (q) => new Date(q.fecha) },
    { titulo: 'Comprador', valor: (q) => q.comprador, ancho: 28 }, { titulo: 'Fabricante', valor: (q) => q.fabricante, ancho: 28 },
    { titulo: 'Producto', valor: (q) => q.producto, ancho: 28 }, { titulo: 'Cantidad', valor: (q) => q.cantidad },
    { titulo: 'Precio US$ (sin impuesto)', valor: (q) => q.precio }, { titulo: 'Total US$', valor: (q) => q.total },
    { titulo: 'Plazo (días)', valor: (q) => q.plazo_dias }, { titulo: 'Estado', valor: (q) => q.estado }, { titulo: 'Orden', valor: (q) => q.orden },
  ], filas)

  return (
    <div>
      <EncabezadoPagina titulo="Cotizaciones" descripcion="Seguimiento del motor comercial: cotización, aceptación y orden con la modalidad A o B bloqueada."
        acciones={<><BotonActualizar alActualizar={cot.lista.recargar} cargando={cot.lista.cargando} /><Boton variante="secundario" icono={Download} disabled={!filas.length} onClick={exportar}>Exportar Excel</Boton></>} />
      <Pestanas opciones={[{ clave: '', etiqueta: 'Todas' }, ...(cot.lista.datos?.estados ?? []).map((e) => ({ clave: e, etiqueta: e }))]} activa={cot.estado} alCambiar={cot.setEstado} />
      {cot.lista.error ? <MensajeError mensaje={cot.lista.error} alReintentar={cot.lista.recargar} /> : (
        <TablaCotizaciones filas={filas} cargando={cot.lista.cargando} ver="jcb" alAbrir={cot.abrir} vacio="Sin cotizaciones." />
      )}
      <DetalleCotizacion cot={cot} />
    </div>
  )
}
