import { Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import Pestanas from '../../components/common/Pestanas'
import DetalleCotizacion from '../../components/cotizaciones/DetalleCotizacion'
import TablaCotizaciones from '../../components/cotizaciones/TablaCotizaciones'
import useCotizaciones, { useUsoCotizaciones } from '../../hooks/useCotizaciones'

export default function MisCotizaciones() {
  const cot = useCotizaciones()
  const uso = useUsoCotizaciones()
  const navegar = useNavigate()
  return (
    <div>
      <EncabezadoPagina titulo="Mis cotizaciones" descripcion="Solicita, compara y acepta cotizaciones de los fabricantes."
        acciones={<><BotonActualizar alActualizar={cot.lista.recargar} cargando={cot.lista.cargando} /><Boton icono={Plus} onClick={() => navegar('/catalogo')}>Nueva cotización</Boton></>} />
      {uso.datos && <p className="mb-3 text-sm text-texto-suave">Cotizaciones del mes: {uso.datos.usadas}{uso.datos.limite != null ? ` / ${uso.datos.limite}` : ''} · plan {uso.datos.plan}</p>}
      <Pestanas opciones={[{ clave: '', etiqueta: 'Todas' }, ...(cot.lista.datos?.estados ?? []).map((e) => ({ clave: e, etiqueta: e }))]} activa={cot.estado} alCambiar={cot.setEstado} />
      {cot.lista.error ? <MensajeError mensaje={cot.lista.error} alReintentar={cot.lista.recargar} /> : (
        <TablaCotizaciones filas={cot.lista.datos?.cotizaciones} cargando={cot.lista.cargando} ver="comprador" alAbrir={cot.abrir}
          vacio="Aún no solicitaste cotizaciones. Elige un producto en el catálogo." />
      )}
      <DetalleCotizacion cot={cot} />
    </div>
  )
}
