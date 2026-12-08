import { AlarmClock, CheckCircle2, MessageSquareWarning, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { Route, Routes, useNavigate, useParams } from 'react-router-dom'
import DetalleCaso from '../../components/casos/DetalleCaso'
import ModalNuevoCaso from '../../components/casos/ModalNuevoCaso'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Pestanas from '../../components/common/Pestanas'
import Tabla from '../../components/common/Tabla'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import { useAuth } from '../../context/AuthContext'
import { useCasos, VISTAS_CASOS } from '../../hooks/useCasos'
import { fecha } from '../../utils/formato'

/** Reclamos y casos (JCB) y Reclamos y devoluciones (comprador y fabricante): la API filtra por empresa. */
export default function Casos() {
  return (
    <Routes>
      <Route index element={<ListaCasos />} />
      <Route path=":id" element={<Detalle />} />
    </Routes>
  )
}

function Detalle() {
  const { id } = useParams()
  const navegar = useNavigate()
  return <DetalleCaso key={id} id={Number(id)} alVolver={() => navegar('..')} />
}

function ListaCasos() {
  const c = useCasos()
  const navegar = useNavigate()
  const { usuario } = useAuth()
  const [nuevo, setNuevo] = useState(false)
  const esEmpresa = Boolean(usuario?.empresa)
  const r = c.lista.datos?.resumen

  const columnas = [
    { clave: 'codigo', titulo: 'Caso', className: 'whitespace-nowrap', render: (x) => <b className="whitespace-nowrap">{x.codigo}</b> },
    { clave: 'tipo', titulo: 'Tipo' },
    { clave: 'orden', titulo: 'Orden', render: (x) => <span className="whitespace-nowrap">{x.orden.codigo}{x.orden.cancelada && <span className="ml-1"><Insignia>Cancelada</Insignia></span>}</span> },
    { clave: 'partes', titulo: 'Comprador → fabricante', render: (x) => <span className="text-texto-suave">{x.comprador} → {x.fabricante}</span> },
    ...(esEmpresa ? [] : [{ clave: 'area', titulo: 'Área', render: (x) => x.area ?? '—' }]),
    { clave: 'plazo', titulo: 'Responder hasta', render: (x) => <span className={x.vencido ? 'font-medium text-peligro' : ''}>{fecha(x.plazo)}{x.vencido && ' · vencido'}</span> },
    { clave: 'estado', titulo: 'Estado', render: (x) => <Insignia>{x.estado}</Insignia> },
  ]

  return (
    <div>
      <EncabezadoPagina titulo={esEmpresa ? 'Reclamos y devoluciones' : 'Reclamos y casos'}
        descripcion="Reclamos, devoluciones y cancelaciones de órdenes. Cada caso tiene un área responsable y un plazo de respuesta en días hábiles."
        acciones={<><BotonActualizar alActualizar={c.lista.recargar} cargando={c.lista.cargando} />{esEmpresa && <Boton icono={Plus} onClick={() => setNuevo(true)}>Nuevo caso</Boton>}</>} />
      {c.lista.error ? <MensajeError mensaje={c.lista.error} alReintentar={c.lista.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <TarjetaIndicador etiqueta="En curso" icono={MessageSquareWarning} valor={r?.en_curso ?? '—'} detalle="Abiertos o en análisis" />
            <TarjetaIndicador etiqueta="Plazo vencido" icono={AlarmClock} valor={r?.vencidos ?? '—'} detalle="En curso y fuera de plazo" />
            <TarjetaIndicador etiqueta="Resueltos" icono={CheckCircle2} valor={r?.resueltos ?? '—'} detalle="Con respuesta de JCB" />
          </div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <Pestanas opciones={VISTAS_CASOS} activa={c.vista} alCambiar={c.cambiarVista} />
            <label className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-texto-suave" aria-hidden />
              <input type="search" value={c.texto} onChange={(e) => c.buscar(e.target.value)} placeholder="Buscar caso, orden o empresa" aria-label="Buscar"
                className="w-full rounded-control border border-borde bg-superficie py-2 pl-8 pr-3 text-sm outline-none focus:border-primario" />
            </label>
          </div>
          <Tabla columnas={columnas} filas={c.filtrados} cargando={c.lista.cargando} alFila={(x) => navegar(String(x.id))}
            vacio={c.vista === 'en_curso' ? 'No hay casos en curso.' : 'No hay casos.'} />
        </>
      )}
      <ModalNuevoCaso abierto={nuevo} alCerrar={() => setNuevo(false)} alCreado={(id) => navegar(String(id))} />
    </div>
  )
}
