import { AlertTriangle, CheckCircle2, Download, FileWarning, LayoutGrid, Search, Table2, Wallet } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMenu } from '../../context/MenuContext'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import Pestanas from '../../components/common/Pestanas'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import ExpedienteOrden from '../../components/ordenes/ExpedienteOrden'
import TablaOrdenes from '../../components/ordenes/TablaOrdenes'
import TableroOrdenes from '../../components/ordenes/TableroOrdenes'
import useOrdenes, { VISTAS } from '../../hooks/useOrdenes'
import { exportarExcel } from '../../utils/exportarExcel'
import { monto } from '../../utils/formato'

/** Órdenes (JCB) y Mis órdenes (comprador y fabricante): la API filtra por empresa. */
export default function Ordenes() {
  return (
    <Routes>
      <Route index element={<ListaOrdenes />} />
      <Route path=":id" element={<Expediente />} />
    </Routes>
  )
}

function Expediente() {
  const { id } = useParams()
  const navegar = useNavigate()
  return <ExpedienteOrden key={id} id={Number(id)} alVolver={() => navegar('..')} />
}

function ListaOrdenes() {
  const o = useOrdenes()
  const navegar = useNavigate()
  const [modo, setModo] = useState('tabla')
  const menu = useMenu()
  const { pathname } = useLocation()
  // El mismo componente sirve a "Órdenes" (JCB) y "Mis órdenes": el título sale del menú del rol.
  const titulo = menu.secciones.flatMap((s) => s.items).find((i) => pathname.startsWith(i.ruta))?.titulo ?? 'Órdenes'
  const d = o.lista.datos
  const parte = d?.parte ?? null
  const ind = d?.indicadores

  const exportar = () => exportarExcel('Ordenes', 'Órdenes', [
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
  ], o.filtradas).catch(() => toast.error('No se pudo exportar.'))

  return (
    <div>
      <EncabezadoPagina titulo={titulo} descripcion="Órdenes con avance, entrega prometida y riesgo. Haz clic en una para abrir su expediente 360°."
        acciones={<><BotonActualizar alActualizar={o.lista.recargar} cargando={o.lista.cargando} /><Boton variante="secundario" icono={Download} disabled={!o.filtradas.length} onClick={exportar}>Exportar</Boton></>} />
      {o.lista.error ? <MensajeError mensaje={o.lista.error} alReintentar={o.lista.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <TarjetaIndicador etiqueta="Valor en curso" icono={Wallet} valor={ind ? monto(ind.valor_en_curso) : '—'} detalle={ind ? `${ind.activas} órdenes activas` : null} />
            <TarjetaIndicador etiqueta="Atrasadas" icono={AlertTriangle} valor={ind?.atrasadas ?? '—'} detalle="Más de 3 días sobre el plan" />
            <TarjetaIndicador etiqueta="Entregadas" icono={CheckCircle2} valor={ind?.entregadas ?? '—'} detalle="Cerradas" />
            <TarjetaIndicador etiqueta="Con reclamo" icono={FileWarning} valor={ind?.con_reclamo ?? '—'} detalle="Reclamos, devoluciones o cancelaciones en curso" />
          </div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex rounded-control border border-borde bg-superficie p-0.5" role="group" aria-label="Vista">
              {[['tabla', 'Tabla', Table2], ['tablero', 'Tablero', LayoutGrid]].map(([clave, etiqueta, Icono]) => (
                <button key={clave} type="button" aria-pressed={modo === clave} onClick={() => { setModo(clave); if (clave === 'tablero') o.cambiarVista('todas') }}
                  className={`inline-flex items-center gap-1 rounded-control px-3 py-1 text-sm ${modo === clave ? 'bg-primario text-primario-texto' : 'text-texto-suave'}`}>
                  <Icono className="size-4" aria-hidden />{etiqueta}
                </button>
              ))}
            </div>
            <label className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-texto-suave" aria-hidden />
              <input type="search" value={o.texto} onChange={(e) => o.buscar(e.target.value)} placeholder="Buscar orden, producto o empresa" aria-label="Buscar"
                className="w-full rounded-control border border-borde bg-superficie py-2 pl-8 pr-3 text-sm outline-none focus:border-primario" />
            </label>
          </div>
          {modo === 'tabla' ? (
            <>
              <Pestanas opciones={VISTAS.map((v) => ({ clave: v.clave, etiqueta: `${v.etiqueta} (${o.conteo(v.clave)})` }))} activa={o.vista} alCambiar={o.cambiarVista} />
              <TablaOrdenes o={o} parte={parte} alAbrir={(id) => navegar(String(id))} />
            </>
          ) : <TableroOrdenes etapas={d?.etapas ?? []} ordenes={o.filtradas} parte={parte} alAbrir={(id) => navegar(String(id))} />}
        </>
      )}
    </div>
  )
}
