import { CheckCircle2, Clock, MessageSquareReply, Plus, Scale, XCircle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from '@/navegacion'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import Comparador from '../../components/cotizaciones/Comparador'
import DetalleCotizacion from '../../components/cotizaciones/DetalleCotizacion'
import ListaCotizaciones from '../../components/cotizaciones/ListaCotizaciones'
import useCotizaciones, { useUsoCotizaciones } from '../../hooks/useCotizaciones'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { COTIZACION } from '../../utils/estados'

/* Filtros y tarjetas dinámicas: sin el parámetro de estado la API envía todas las cotizaciones del comprador. */
const TARJETAS = [
  { clave: 'por_decidir', prueba: (q) => q.estado === COTIZACION.RESPONDIDA && !q.contraoferta_pendiente },
  { clave: 'esperando', prueba: (q) => q.estado === COTIZACION.SOLICITADA || (q.estado === COTIZACION.RESPONDIDA && q.contraoferta_pendiente) },
  { clave: 'aceptadas', prueba: (q) => q.estado === COTIZACION.ACEPTADA },
  { clave: 'cerradas', prueba: (q) => [COTIZACION.RECHAZADA, COTIZACION.VENCIDA, COTIZACION.ANULADA].includes(q.estado) },
]
const TEXTO = (q) => [q.codigo, q.fabricante, q.producto, q.orden]

/** Mis cotizaciones (comprador): solicita, compara y acepta. */
export default function MisCotizaciones() {
  const cot = useCotizaciones()
  const uso = useUsoCotizaciones()
  const navegar = useNavigate()
  const [comparar, setComparar] = useState(false)
  const d = cot.lista.datos
  const filtros = useMemo(() => [
    { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (q) => q.estado, opciones: (d?.estados ?? []).map((e) => ({ value: e, label: e })) },
    { clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes', valor: (q) => q.fabricante },
  ], [d])
  const f = useFiltrosLista(d?.cotizaciones, { filtros, tarjetas: TARJETAS, texto: TEXTO })
  const ofertas = d?.cotizaciones.filter((q) => q.estado === COTIZACION.RESPONDIDA && q.precio != null) ?? []
  const tarjeta = (clave) => ({ valor: d ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  return (
    <div>
      <EncabezadoPagina titulo="Mis cotizaciones" descripcion="Aquí ves los precios que pediste. Compara, pide un mejor precio o acepta."
        acciones={<><BotonActualizar alActualizar={cot.lista.recargar} cargando={cot.lista.cargando} />{ofertas.length > 1 && <Boton variante="acento" icono={Scale} onClick={() => setComparar(true)}>Comparar {ofertas.length} ofertas</Boton>}<Boton icono={Plus} onClick={() => navegar('/catalogo')}>Nueva cotización</Boton></>} />
      {uso.datos && <p className="mb-3 text-sm text-texto-suave">Cotizaciones del mes: {uso.datos.usadas}{uso.datos.limite != null ? ` / ${uso.datos.limite}` : ''} · plan {uso.datos.plan}</p>}
      {cot.lista.error ? <MensajeError mensaje={cot.lista.error} alReintentar={cot.lista.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Por decidir" icono={MessageSquareReply} detalle="El fabricante ya respondió: acepta o rechaza" {...tarjeta('por_decidir')} />
            <TarjetaIndicador etiqueta="Esperando al fabricante" icono={Clock} detalle="Sin respuesta o con tu contraoferta" {...tarjeta('esperando')} />
            <TarjetaIndicador etiqueta="Aceptadas" icono={CheckCircle2} detalle="Ya son una orden" {...tarjeta('aceptadas')} />
            <TarjetaIndicador etiqueta="Rechazadas, vencidas o anuladas" icono={XCircle} detalle="Sin orden" {...tarjeta('cerradas')} />
          </div>
          <BarraFiltros f={f} placeholder="Buscar cotización, producto u orden" />
          <ListaCotizaciones filas={f.filtrados} cargando={cot.lista.cargando} ver="comprador" alAbrir={cot.abrir} alPdf={cot.pdf}
            vacio={f.activos ? 'Ninguna cotización coincide con los filtros.' : 'Aún no solicitaste cotizaciones. Elige un producto en el catálogo.'} />
        </>
      )}
      {comparar && <Comparador cotizaciones={ofertas} alCerrar={() => setComparar(false)} alAbrir={(id) => { setComparar(false); cot.abrir(id) }} />}
      <DetalleCotizacion cot={cot} />
    </div>
  )
}
