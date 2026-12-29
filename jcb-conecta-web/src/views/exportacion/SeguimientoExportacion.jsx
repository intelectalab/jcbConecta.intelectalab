import { CheckCircle2, Clock, PackageOpen, Plane, Ship, Star, Truck } from 'lucide-react'
import { useNavigate } from '@/navegacion'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import MensajeError from '../../components/common/MensajeError'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import { NombreOrden } from '../../components/vida/Enlaces'
import ImagenProducto from '../../components/vida/ImagenProducto'
import Recorrido from '../../components/vida/Recorrido'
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
      <EncabezadoPagina titulo="Seguimiento de exportación" descripcion="Dónde está cada pedido, de Lima a tu ciudad."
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
          {!r.datos ? <Cargando /> : !f.filtrados.length ? (
            <EstadoVacio mensaje={f.activos ? 'Ninguna orden coincide con los filtros.' : 'Todavía no hay envíos.'} detalle={f.activos ? undefined : 'Aparecen cuando el fabricante despacha desde Gamarra.'} />
          ) : (
            <ul className="flex flex-col gap-4">
              {f.filtrados.map((o, i) => <li key={o.id} className="entra" style={{ '--i': i }}><Viaje o={o} /></li>)}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

const ICONO_VIA = { Aérea: Plane, Marítima: Ship, Terrestre: Truck }
/** Dónde está y qué significa, en una frase. Nunca promete una fecha de llegada: depende del transportista y la aduana. */
function situacion(o) {
  const k = o.consolidado
  if (o.estado === CONSOLIDADO.ENTREGADO) return ['Entregado', 'Llegó. Revísalo y cuéntanos cómo estuvo.']
  if (k) return [k.tramos[k.tramo_actual]?.nombre ?? k.estado, k.tramo_actual === 0 ? 'JCB prepara los bultos y los documentos.' : k.tramo_actual === 1 ? 'Tu pedido ya salió de Lima.' : 'Sigue su camino. Te avisaremos en cada tramo.']
  if (o.envio_propio) return ['En camino a tu dirección', `Salió de Lima el ${fecha(o.envio_propio.salida)}.`]
  if (o.etapa === ETAPA_RECIBIDA) return ['En el almacén de JCB, por embarcar', 'JCB lo contó y revisó. Falta asignarle un viaje.']
  return ['Camino al almacén de JCB', 'JCB lo contará y revisará al llegar.']
}

function Viaje({ o }) {
  const navegar = useNavigate()
  const k = o.consolidado
  const via = k?.via ?? o.envio_propio?.via
  const Icono = ICONO_VIA[via] ?? PackageOpen
  const [titulo, detalle] = situacion(o)
  const entregado = o.estado === CONSOLIDADO.ENTREGADO
  const datos = [['Vía', via], ['Destino', k?.destino], ['Tus bultos', o.bultos], ['Transportista', o.transportista], ['Guía', o.guia], ['Entregado', o.envio_propio?.entrega && fecha(o.envio_propio.entrega)]].filter(([, v]) => v)
  return (
    <article className="overflow-hidden rounded-tarjeta border border-borde bg-superficie">
      <div className="flex items-center gap-4 bg-primario p-4 text-primario-texto sm:p-5">
        <ImagenProducto src={o.imagen} nombre={o.producto} className="size-16 shrink-0 rounded-control" />
        <div className="min-w-0 flex-1">
          <div className="text-sm text-lateral-texto"><NombreOrden id={o.id}>{o.codigo}</NombreOrden> · {o.cantidad.toLocaleString('es-PE')} u. de {o.producto}</div>
          <h2 className="titular-pagina text-lg leading-tight">{titulo}</h2>
          <p className="text-sm text-lateral-texto">{detalle}</p>
        </div>
        <Icono className="size-8 shrink-0 text-acento-primario max-sm:hidden" aria-hidden />
      </div>
      <div className="hilo text-acento" aria-hidden />
      {(k || datos.length > 0 || entregado) && (
        <div className="grid grid-cols-1 gap-4 p-4 sm:p-5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          {k && <Recorrido vertical etiqueta={`Tramos de ${o.codigo}`} pasos={k.tramos} hechos={k.tramo_actual + 1} />}
          <div className="flex flex-col gap-3 text-sm">
            {datos.length > 0 && <dl className="flex flex-col gap-2">{datos.map(([n, v]) => <div key={n} className="flex justify-between gap-3 border-b border-borde pb-2"><dt className="text-texto-suave">{n}</dt><dd className="min-w-0 break-words text-right font-medium">{v}</dd></div>)}</dl>}
            {entregado ? <Boton className="self-start" icono={Star} onClick={() => navegar(`/mis-ordenes/${o.id}`)}>Revisar y calificar</Boton>
              : <p className="text-texto-suave">Los días dependen del transportista y la aduana.</p>}
          </div>
        </div>
      )}
    </article>
  )
}
