import { CheckCircle2, Clock, HandCoins, Hourglass } from 'lucide-react'
import { useMemo } from 'react'
import BarraFiltros from '../../components/common/BarraFiltros'
import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import DetalleCotizacion from '../../components/cotizaciones/DetalleCotizacion'
import ListaCotizaciones from '../../components/cotizaciones/ListaCotizaciones'
import useCotizaciones from '../../hooks/useCotizaciones'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { COTIZACION } from '../../utils/estados'

/* Filtros y tarjetas dinámicas: sin el parámetro de estado la API envía todas las solicitudes del fabricante. */
const TARJETAS = [
  { clave: 'por_responder', prueba: (q) => q.estado === COTIZACION.SOLICITADA },
  { clave: 'contraofertas', prueba: (q) => q.estado === COTIZACION.RESPONDIDA && q.contraoferta_pendiente },
  { clave: 'esperando', prueba: (q) => q.estado === COTIZACION.RESPONDIDA && !q.contraoferta_pendiente },
  { clave: 'aceptadas', prueba: (q) => q.estado === COTIZACION.ACEPTADA },
]
const TEXTO = (q) => [q.codigo, q.comprador, q.ciudad, q.producto, q.orden]

/** Solicitudes de cotización (fabricante): responde con precio y plazo. */
export default function Solicitudes() {
  const cot = useCotizaciones()
  const d = cot.lista.datos
  const filtros = useMemo(() => [
    { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (q) => q.estado, opciones: (d?.estados ?? []).map((e) => ({ value: e, label: e })) },
    { clave: 'comprador', etiqueta: 'Comprador', todos: 'Todos los compradores', valor: (q) => q.comprador },
    { clave: 'ciudad', etiqueta: 'Ciudad', todos: 'Todas las ciudades', valor: (q) => q.ciudad },
  ], [d])
  const f = useFiltrosLista(d?.cotizaciones, { filtros, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: d ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  return (
    <div>
      <EncabezadoPagina titulo="Solicitudes de cotización" descripcion="Los compradores quieren tus prendas. Diles tu precio y en cuántos días las entregas."
        acciones={<BotonActualizar alActualizar={cot.lista.recargar} cargando={cot.lista.cargando} />} />
      {cot.lista.error ? <MensajeError mensaje={cot.lista.error} alReintentar={cot.lista.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Por responder" icono={Clock} detalle="Envía tu precio y plazo" {...tarjeta('por_responder')} />
            <TarjetaIndicador etiqueta="Contraofertas por resolver" icono={HandCoins} detalle="El comprador propone otro precio" {...tarjeta('contraofertas')} />
            <TarjetaIndicador etiqueta="Esperando al comprador" icono={Hourglass} detalle="Ya respondiste" {...tarjeta('esperando')} />
            <TarjetaIndicador etiqueta="Aceptadas" icono={CheckCircle2} detalle="Ya son una orden" {...tarjeta('aceptadas')} />
          </div>
          <BarraFiltros f={f} placeholder="Buscar solicitud, comprador o producto" />
          <ListaCotizaciones filas={f.filtrados} cargando={cot.lista.cargando} ver="fabricante" alAbrir={cot.abrir} alPdf={cot.pdf}
            vacio={f.activos ? 'Ninguna solicitud coincide con los filtros.' : 'No tienes solicitudes.'} />
        </>
      )}
      <DetalleCotizacion cot={cot} />
    </div>
  )
}
