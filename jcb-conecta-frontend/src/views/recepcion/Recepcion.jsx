import { AlertTriangle, PackageCheck, Truck, Warehouse } from 'lucide-react'
import { useEffect, useState } from 'react'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Campo from '../../components/common/Campo'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Tabla from '../../components/common/Tabla'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import { BarraAvance } from '../../components/ordenes/Avance'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import useRecepcion from '../../hooks/useRecepcion'
import { fecha } from '../../utils/formato'
import { RECEPCION } from '../../utils/estados'

const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' })

/* Filtros y tarjetas dinámicas (la API envía todas las órdenes despachadas; se filtran en el navegador). Hitos: 4 despachada, 5 recibida en JCB, 6 entregada. */
const FILTROS = [
  { clave: 'logistica', etiqueta: 'Estado logístico', todos: 'Todos los estados', valor: (o) => o.logistica },
  { clave: 'recepcion', etiqueta: 'Recepción', todos: 'Toda recepción', valor: (o) => o.recepcion?.estado ?? 'Sin recepción' },
  { clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes', valor: (o) => o.fabricante },
  { clave: 'comprador', etiqueta: 'Comprador', todos: 'Todos los compradores', valor: (o) => o.comprador },
]
const TARJETAS = [
  { clave: 'por_recibir', prueba: (o) => o.hito === 4 },
  { clave: 'en_almacen', prueba: (o) => o.hito === 5 },
  { clave: 'entregadas', prueba: (o) => o.hito === 6 },
  { clave: 'con_observaciones', prueba: (o) => o.recepcion?.estado === RECEPCION.CON_OBSERVACIONES },
]
const TEXTO = (o) => [o.codigo, o.fabricante, o.comprador, o.producto]

/** Recepción y logística (JCB): órdenes despachadas por recibir y estado logístico de cada orden. */
export default function Recepcion() {
  const rec = useRecepcion()
  const r = rec.lista
  const [orden, setOrden] = useState(null)
  const f = useFiltrosLista(r.datos?.ordenes, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: r.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  const columnas = [
    { clave: 'codigo', titulo: 'Orden', render: (o) => <b className="whitespace-nowrap">{o.codigo}</b> },
    { clave: 'empresas', titulo: 'Fabricante / comprador', render: (o) => <>{o.fabricante}<div className="text-xs text-texto-suave">{o.comprador}</div></> },
    { clave: 'producto', titulo: 'Producto', render: (o) => <>{o.producto}<div className="text-xs text-texto-suave">{o.cantidad.toLocaleString('es-PE')} u.</div></> },
    { clave: 'avance', titulo: 'Avance', render: (o) => <BarraAvance hito={o.hito} ancho="w-24" /> },
    { clave: 'logistica', titulo: 'Estado logístico', render: (o) => <>{o.logistica}{o.despacho && <div className="text-xs text-texto-suave">Despachado {fecha(o.despacho)}</div>}</> },
    { clave: 'recepcion', titulo: 'Recepción', render: (o) => (o.recepcion ? <><Insignia>{o.recepcion.estado}</Insignia><div className="text-xs text-texto-suave">{fecha(o.recepcion.fecha)} · {o.recepcion.bultos} bultos · {Number(o.recepcion.peso_kg).toLocaleString('es-PE')} kg</div></> : '—') },
    { clave: 'entrega', titulo: 'Entrega prom.', render: (o) => fecha(o.entrega_prometida) },
    { clave: 'accion', titulo: '', className: 'text-right', render: (o) => (o.puede_recibir ? <Boton tamano="sm" onClick={() => setOrden(o)}>Registrar recepción</Boton> : null) },
  ]

  return (
    <div>
      <EncabezadoPagina titulo="Recepción y logística" descripcion="Registra la mercadería despachada desde Gamarra al llegar al almacén de JCB. La recepción marca el hito «Recibido en JCB» y registra el ingreso al almacén."
        acciones={<BotonActualizar alActualizar={r.recargar} cargando={r.cargando} />} />
      {r.error ? <MensajeError mensaje={r.error} alReintentar={r.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Por recibir" icono={Truck} detalle="Despachadas, en tránsito a JCB" {...tarjeta('por_recibir')} />
            <TarjetaIndicador etiqueta="En almacén" icono={Warehouse} detalle="Recibidas, listas para envío" {...tarjeta('en_almacen')} />
            <TarjetaIndicador etiqueta="Entregadas" icono={PackageCheck} detalle="Ya en manos del comprador" {...tarjeta('entregadas')} />
            <TarjetaIndicador etiqueta="Con observaciones" icono={AlertTriangle} detalle="Recepción no conforme" {...tarjeta('con_observaciones')} />
          </div>
          <BarraFiltros f={f} placeholder="Buscar orden, empresa o producto" />
          <Tabla columnas={columnas} filas={f.filtrados} cargando={r.cargando}
            vacio={f.activos ? 'Ninguna orden coincide con los filtros.' : 'Aún no hay órdenes despachadas.'} />
        </>
      )}
      <ModalRecepcion orden={orden} estados={r.datos?.estados ?? []} ubicaciones={r.datos?.ubicaciones ?? []} alCerrar={() => setOrden(null)} alRegistrar={rec.registrar} />
    </div>
  )
}

function ModalRecepcion({ orden, estados, ubicaciones, alCerrar, alRegistrar }) {
  const [datos, setDatos] = useState({})
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  useEffect(() => { if (orden) { setDatos({ fecha: hoy(), bultos: '', peso_kg: '', estado: 'Conforme', observaciones: '', unidades: orden.cantidad, ubicacion_id: ubicaciones[0]?.id ?? '' }); setErrores({}) } }, [orden])
  const cambiar = (k) => (e) => setDatos((d) => ({ ...d, [k]: e.target.value }))

  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await alRegistrar(orden.id, datos)
    setEnviando(false)
    setErrores(r.errores)
    if (r.ok) alCerrar()
  }

  return (
    <Modal abierto={Boolean(orden)} titulo={`Registrar recepción · ${orden?.codigo ?? ''}`} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-recepcion" cargando={enviando}>Registrar</Boton></>}>
      <form id="form-recepcion" onSubmit={enviar} className="grid gap-3 sm:grid-cols-2">
        <p className="text-sm text-texto-suave sm:col-span-2">{orden?.producto} · {orden?.cantidad?.toLocaleString('es-PE')} u. · {orden?.fabricante}</p>
        <Campo etiqueta="Fecha de recepción" type="date" required max={hoy()} value={datos.fecha ?? ''} onChange={cambiar('fecha')} error={errores.fecha} />
        <Campo etiqueta="Estado" error={errores.estado}>
          <select className="w-full rounded-control border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" value={datos.estado ?? ''} onChange={cambiar('estado')}>
            {estados.map((x) => <option key={x}>{x}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Bultos" type="number" min="1" required value={datos.bultos ?? ''} onChange={cambiar('bultos')} error={errores.bultos} />
        <Campo etiqueta="Peso (kg)" type="number" min="0.01" step="0.01" required value={datos.peso_kg ?? ''} onChange={cambiar('peso_kg')} error={errores.peso_kg} />
        <Campo etiqueta="Unidades recibidas" type="number" min="1" max={orden?.cantidad} required value={datos.unidades ?? ''} onChange={cambiar('unidades')} error={errores.unidades}
          ayuda="Entran al almacén con esta recepción." />
        <Campo etiqueta="Ubicación en almacén" error={errores.ubicacion_id}>
          <select className="w-full rounded-control border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" value={datos.ubicacion_id ?? ''} onChange={cambiar('ubicacion_id')}>
            {ubicaciones.map((u) => <option key={u.id} value={u.id}>{u.codigo}</option>)}
          </select>
        </Campo>
        <Campo className="sm:col-span-2" etiqueta={datos.estado === RECEPCION.CON_OBSERVACIONES ? 'Observaciones' : 'Observaciones (opcional)'} como="textarea" rows={3} maxLength={1000}
          required={datos.estado === RECEPCION.CON_OBSERVACIONES} value={datos.observaciones ?? ''} onChange={cambiar('observaciones')} error={errores.observaciones} />
      </form>
    </Modal>
  )
}
