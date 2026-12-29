import { AlertTriangle, CheckCircle2, Download, FileWarning, Columns3, LayoutGrid, Wallet } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useLocation, useNavigate, useParams } from '@/navegacion'
import { useMenu } from '../../context/MenuContext'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import ExpedienteOrden from '../../components/ordenes/ExpedienteOrden'
import ListaOrdenes from '../../components/ordenes/ListaOrdenes'
import TableroOrdenes from '../../components/ordenes/TableroOrdenes'
import useOrdenes from '../../hooks/useOrdenes'
import { exportarExcel } from '../../utils/exportarExcel'
import { monto } from '../../utils/formato'

/* Filtros y tarjetas dinámicas: los aplica y los cuenta la API sobre todas las órdenes visibles, con las reglas de los indicadores (sin canceladas). */
const RIESGOS = [['en_plazo', 'En plazo'], ['riesgo', 'En riesgo'], ['atrasada', 'Atrasada'], ['anticipo', 'Pendiente de anticipo'],
  ['reclamo', 'Reclamo en curso'], ['entregada', 'Entregada'], ['cancelada', 'Cancelada']].map(([value, label]) => ({ value, label }))
const LISTA = {
  filtros: [
    { clave: 'etapa', etiqueta: 'Etapa', todos: 'Todas las etapas' },
    { clave: 'comprador', etiqueta: 'Comprador', todos: 'Todos los compradores' },
    { clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes' },
    { clave: 'modalidad', etiqueta: 'Modalidad', todos: 'Todas las modalidades', opciones: [{ value: 'A', label: 'Modalidad A' }, { value: 'B', label: 'Modalidad B' }] },
    { clave: 'riesgo', etiqueta: 'Riesgo', todos: 'Todos los riesgos', opciones: RIESGOS },
  ],
  tarjetas: ['en_curso', 'activas', 'atrasadas', 'entregadas', 'con_reclamo'],
  porPagina: 9,
  orden: { clave: 'codigo', dir: 'desc' },
}

export function Detalle() {
  const { id } = useParams()
  const navegar = useNavigate()
  return <ExpedienteOrden key={id} id={Number(id)} alVolver={() => navegar('..')} />
}

/** Órdenes (JCB) y Mis órdenes (comprador y fabricante): la API filtra por empresa. */
export default function Ordenes() {
  const [modo, setModo] = useState('tarjetas')
  const o = useOrdenes(LISTA, modo === 'tablero')
  const navegar = useNavigate()
  const [exportando, setExportando] = useState(false)
  const menu = useMenu()
  const { pathname } = useLocation()
  // El mismo componente sirve a "Órdenes" (JCB) y "Mis órdenes": el título sale del menú del rol.
  const titulo = menu.secciones.flatMap((s) => s.items).find((i) => pathname.startsWith(i.ruta))?.titulo ?? 'Órdenes'
  const d = o.lista.datos
  const parte = d?.parte ?? null
  const f = o.f
  // La empresa propia no se filtra (comprador y fabricante solo ven sus órdenes); las etapas van en el orden del proceso.
  const etapas = [...(d?.etapas ?? []), 'Cancelada']
  const barra = {
    ...f,
    filtros: f.filtros.filter((x) => x.clave !== parte).map((x) => (x.clave === 'etapa'
      ? { ...x, opciones: etapas.filter((e) => x.opciones.some((op) => op.value === e)).map((e) => ({ value: e, label: e })) } : x)),
  }
  const tarjeta = (clave) => ({ activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })
  const conteo = (clave) => (d ? f.conteos[clave] : '—')

  const exportar = async () => {
    setExportando(true)
    try { await aExcel((await o.lista.exportar()).ordenes) } catch { toast.error('No se pudo exportar.') }
    setExportando(false)
  }
  const aExcel = (filas) => exportarExcel('Ordenes', 'Órdenes', [
    { titulo: 'Orden', valor: (x) => x.codigo },
    ...(parte !== 'comprador' ? [{ titulo: 'Comprador', valor: (x) => x.comprador, ancho: 28 }] : []),
    ...(parte !== 'fabricante' ? [{ titulo: 'Fabricante', valor: (x) => x.fabricante, ancho: 28 }] : []),
    { titulo: 'Producto', valor: (x) => x.producto, ancho: 28 },
    { titulo: 'Cantidad', valor: (x) => x.cantidad },
    { titulo: parte === 'fabricante' ? 'Valor US$' : 'Total US$', valor: (x) => x.total },
    { titulo: 'Modalidad', valor: (x) => x.modalidad },
    { titulo: 'Hitos', valor: (x) => `${x.hito}/6` },
    { titulo: 'Etapa', valor: (x) => x.etapa, ancho: 26 },
    { titulo: 'Entrega prometida', valor: (x) => x.entrega_prometida },
    { titulo: 'Riesgo', valor: (x) => x.riesgo.etiqueta },
  ], filas)

  return (
    <div>
      <EncabezadoPagina titulo={titulo} descripcion="Órdenes con avance, entrega prometida y riesgo. Haz clic en una para abrir su expediente 360°."
        acciones={<><BotonActualizar alActualizar={o.lista.recargar} cargando={o.lista.cargando} /><Boton variante="secundario" icono={Download} cargando={exportando} disabled={!f.coincidencias} onClick={exportar}>Exportar</Boton></>} />
      {o.lista.error ? <MensajeError mensaje={o.lista.error} alReintentar={o.lista.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Valor en curso" icono={Wallet} valor={d ? monto(f.conteos.en_curso) : '—'} detalle={d ? `${f.conteos.activas} órdenes activas` : null} {...tarjeta('en_curso')} />
            <TarjetaIndicador etiqueta="Atrasadas" icono={AlertTriangle} valor={conteo('atrasadas')} detalle="Más de 3 días sobre el plan" {...tarjeta('atrasadas')} />
            <TarjetaIndicador etiqueta="Entregadas" icono={CheckCircle2} valor={conteo('entregadas')} detalle="Cerradas" {...tarjeta('entregadas')} />
            <TarjetaIndicador etiqueta="Con reclamo" icono={FileWarning} valor={conteo('con_reclamo')} detalle="Reclamos, devoluciones o cancelaciones en curso" {...tarjeta('con_reclamo')} />
          </div>
          <BarraFiltros f={barra} placeholder="Buscar orden, producto o empresa" extra={(
            <div className="flex rounded-control border border-borde bg-superficie p-0.5" role="group" aria-label="Vista">
              {[['tarjetas', 'Tarjetas', LayoutGrid], ['tablero', 'Por etapa', Columns3]].map(([clave, etiqueta, Icono]) => (
                <button key={clave} type="button" aria-pressed={modo === clave} onClick={() => setModo(clave)}
                  className={`inline-flex items-center gap-1 rounded-control px-3 py-1 text-sm ${modo === clave ? 'bg-primario text-primario-texto' : 'text-texto-suave'}`}>
                  <Icono className="size-4" aria-hidden />{etiqueta}
                </button>
              ))}
            </div>
          )} />
          {modo === 'tarjetas'
            ? <ListaOrdenes o={o} parte={parte} alAbrir={(id) => navegar(String(id))} />
            : <TableroOrdenes etapas={d?.etapas ?? []} ordenes={d?.ordenes ?? []} porEtapa={d?.por_etapa} parte={parte} alAbrir={(id) => navegar(String(id))} />}
        </>
      )}
    </div>
  )
}
