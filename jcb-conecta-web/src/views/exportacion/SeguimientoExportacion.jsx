import { CheckCircle2, Clock, PackageOpen, Ship } from 'lucide-react'
import BarraFiltros from '../../components/common/BarraFiltros'
import BotonActualizar from '../../components/common/BotonActualizar'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import LineaTramos from '../../components/exportacion/LineaTramos'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { useSeguimiento } from '../../hooks/useLogistica'
import { fecha } from '../../utils/formato'
import { CONSOLIDADO, ETAPA_RECIBIDA } from '../../utils/estados'

const estado = (o) => o.estado
const POR_CONSOLIDAR = 'Por consolidar'
const FILTROS = [
  { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: estado },
  { clave: 'via', etiqueta: 'Vía', todos: 'Todas las vías', valor: (o) => o.consolidado?.via ?? o.envio_propio?.via ?? 'Sin vía' },
]
const TARJETAS = [
  { clave: 'sin_consolidar', prueba: (o) => o.estado === POR_CONSOLIDAR },
  { clave: 'preparacion', prueba: (o) => o.estado === CONSOLIDADO.EN_PREPARACION },
  { clave: 'transito', prueba: (o) => o.estado === CONSOLIDADO.EN_TRANSITO },
  { clave: 'entregadas', prueba: (o) => o.estado === CONSOLIDADO.ENTREGADO },
]
const TEXTO = (o) => [o.codigo, o.producto, o.consolidado?.codigo]

/** Seguimiento de exportación (comprador, F2-4): dónde está tu mercadería, tramo por tramo. */
export default function SeguimientoExportacion() {
  const r = useSeguimiento()
  const f = useFiltrosLista(r.datos?.ordenes, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: r.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  return (
    <div>
      <EncabezadoPagina titulo="Seguimiento de exportación" descripcion="Dónde está tu mercadería, tramo por tramo, desde el almacén de JCB en Lima hasta la entrega."
        acciones={<BotonActualizar alActualizar={r.recargar} cargando={r.cargando} />} />
      {r.error ? <MensajeError mensaje={r.error} alReintentar={r.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Por consolidar" icono={Clock} detalle="Aún sin envío preparado" {...tarjeta('sin_consolidar')} />
            <TarjetaIndicador etiqueta="En preparación" icono={PackageOpen} detalle="En el almacén de JCB" {...tarjeta('preparacion')} />
            <TarjetaIndicador etiqueta="En tránsito" icono={Ship} detalle="Camino a su destino" {...tarjeta('transito')} />
            <TarjetaIndicador etiqueta="Entregadas" icono={CheckCircle2} detalle="Ya en tus manos" {...tarjeta('entregadas')} />
          </div>
          <BarraFiltros f={f} placeholder="Buscar orden, producto o consolidado" />
          {r.cargando && !r.datos ? <Cargando /> : !f.filtrados.length ? (
            <EstadoVacio mensaje={f.activos ? 'Ninguna orden coincide con los filtros.' : 'Aún no tienes órdenes despachadas desde Gamarra.'} />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {f.filtrados.map((o) => (
                <Tarjeta key={o.id} titulo={<span><b>{o.codigo}</b> · {o.producto}</span>} acciones={<Insignia>{estado(o)}</Insignia>}>
                  {o.consolidado ? (
                    <>
                      <p className="mb-3 text-sm text-texto-suave">Consolidado {o.consolidado.codigo} · {o.consolidado.via} a {o.consolidado.destino}{o.bultos ? ` · ${o.bultos} bultos` : ''}</p>
                      <LineaTramos tramos={o.consolidado.tramos} actual={o.consolidado.tramo_actual} />
                    </>
                  ) : o.envio_propio ? (
                    <p className="text-sm text-texto-suave">Envío directo{o.envio_propio.via ? ` · ${o.envio_propio.via}` : ''}{o.envio_propio.transportista ? ` · ${o.envio_propio.transportista}` : ''} · salió el {fecha(o.envio_propio.salida)}{o.envio_propio.entrega ? ` · entregada el ${fecha(o.envio_propio.entrega)}` : ''}.</p>
                  ) : (
                    <p className="text-sm text-texto-suave">{o.etapa}.{o.estado === POR_CONSOLIDAR ? (o.etapa === ETAPA_RECIBIDA ? ' JCB está preparando su envío.' : ' Se consolidará cuando llegue a JCB.') : ''}</p>
                  )}
                </Tarjeta>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
