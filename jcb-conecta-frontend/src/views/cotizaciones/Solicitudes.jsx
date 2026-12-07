import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import Pestanas from '../../components/common/Pestanas'
import DetalleCotizacion from '../../components/cotizaciones/DetalleCotizacion'
import TablaCotizaciones from '../../components/cotizaciones/TablaCotizaciones'
import useCotizaciones from '../../hooks/useCotizaciones'

export default function Solicitudes() {
  const cot = useCotizaciones()
  return (
    <div>
      <EncabezadoPagina titulo="Solicitudes de cotización" descripcion="Responde con tu precio y plazo. El comprador decide la aceptación."
        acciones={<BotonActualizar alActualizar={cot.lista.recargar} cargando={cot.lista.cargando} />} />
      <Pestanas opciones={[{ clave: '', etiqueta: 'Todas' }, ...(cot.lista.datos?.estados ?? []).map((e) => ({ clave: e, etiqueta: e }))]} activa={cot.estado} alCambiar={cot.setEstado} />
      {cot.lista.error ? <MensajeError mensaje={cot.lista.error} alReintentar={cot.lista.recargar} /> : (
        <TablaCotizaciones filas={cot.lista.datos?.cotizaciones} cargando={cot.lista.cargando} ver="fabricante" alAbrir={cot.abrir} vacio="No tienes solicitudes." />
      )}
      <DetalleCotizacion cot={cot} />
    </div>
  )
}
