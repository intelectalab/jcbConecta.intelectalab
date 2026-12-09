import { AlertTriangle, PackageCheck, PackageX, Plus, Warehouse } from 'lucide-react'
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
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { useAlmacen } from '../../hooks/useLogistica'
import { fecha } from '../../utils/formato'

const select = 'w-full rounded-control border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20'

/* Saldo por orden: la API envía todas las órdenes con recepción o movimientos; se filtran en el navegador. */
const FILTROS = [
  { clave: 'ubicacion', etiqueta: 'Ubicación', todos: 'Todas las ubicaciones', valor: (o) => o.ubicacion ?? 'Sin ubicación' },
  { clave: 'envio', etiqueta: 'Ficha de envío', todos: 'Con y sin ficha de envío', valor: (o) => (o.con_envio ? 'Con ficha de envío' : 'Sin ficha de envío') },
]
const TARJETAS = [
  { clave: 'unidades', prueba: (o) => o.saldo > 0, suma: (o) => o.saldo },
  { clave: 'sin_envio', prueba: (o) => o.saldo > 0 && !o.con_envio },
  { clave: 'sin_ingreso', prueba: (o) => o.ingresado === 0 },
  { clave: 'despachadas', prueba: (o) => o.ingresado > 0 && o.saldo === 0 },
]
const TEXTO = (o) => [o.codigo, o.producto, o.ubicacion]

/* Movimientos recientes (la API envía los últimos 50). */
const FILTROS_MOV = [
  { clave: 'tipo', etiqueta: 'Tipo', todos: 'Ingresos y salidas', valor: (m) => m.tipo },
  { clave: 'ubicacion', etiqueta: 'Ubicación', todos: 'Todas las ubicaciones', valor: (m) => m.ubicacion },
]
const TEXTO_MOV = (m) => [m.codigo, m.orden, m.detalle]

/** Almacén (JCB): saldo por orden, movimientos, ingreso y salida a despacho. */
export default function Almacen() {
  const { lista, registrarIngreso, registrarSalida } = useAlmacen()
  const [modal, setModal] = useState(null) // { tipo: 'ingreso' } | { tipo: 'salida', orden }
  const d = lista.datos
  const ind = d?.indicadores
  const f = useFiltrosLista(d?.ordenes, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const fm = useFiltrosLista(d?.movimientos, { filtros: FILTROS_MOV, texto: TEXTO_MOV })
  const tarjeta = (clave) => ({ valor: d ? f.conteos[clave].toLocaleString('es-PE') : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  const columnasSaldo = [
    { clave: 'codigo', titulo: 'Orden', render: (o) => <b className="whitespace-nowrap">{o.codigo}</b> },
    { clave: 'producto', titulo: 'Producto' },
    { clave: 'ubicacion', titulo: 'Ubicación', render: (o) => o.ubicacion ?? '—' },
    { clave: 'ingresado', titulo: 'Ingresado', className: 'text-right' },
    { clave: 'despachado', titulo: 'Despachado', className: 'text-right' },
    { clave: 'saldo', titulo: 'Saldo', className: 'text-right', render: (o) => <b>{o.saldo}</b> },
    {
      clave: 'accion', titulo: '', className: 'text-right', render: (o) => (o.saldo > 0
        ? <Boton tamano="sm" variante="secundario" onClick={() => setModal({ tipo: 'salida', orden: o })}>Registrar salida</Boton>
        : o.ingresado > 0 ? <Insignia>Despachada</Insignia> : <span className="text-xs text-texto-suave">Sin ingreso registrado</span>),
    },
  ]
  const columnasMov = [
    { clave: 'codigo', titulo: 'N.º' },
    { clave: 'fecha', titulo: 'Fecha', render: (m) => fecha(m.fecha) },
    { clave: 'orden', titulo: 'Orden', render: (m) => <span className="whitespace-nowrap">{m.orden}</span> },
    { clave: 'tipo', titulo: 'Tipo', render: (m) => <Insignia>{m.tipo}</Insignia> },
    { clave: 'ubicacion', titulo: 'Ubicación' },
    { clave: 'cantidad', titulo: 'Unidades', className: 'text-right', render: (m) => `${m.tipo === 'Ingreso' ? '+' : '−'}${m.cantidad}` },
    { clave: 'detalle', titulo: 'Detalle', render: (m) => <span className="text-xs text-texto-suave">{m.detalle}</span> },
  ]

  return (
    <div>
      <EncabezadoPagina titulo="Almacén" descripcion="Mercadería recibida en JCB: ingreso por orden, ubicación, saldo y salida a despacho. El primer ingreso lo crea la recepción."
        acciones={<><BotonActualizar alActualizar={lista.recargar} cargando={lista.cargando} />
          <Boton icono={Plus} disabled={!d?.ordenes.some((o) => o.puede_ingresar)} onClick={() => setModal({ tipo: 'ingreso' })}>Registrar ingreso</Boton></>} />
      {lista.error ? <MensajeError mensaje={lista.error} alReintentar={lista.recargar} /> : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Unidades en almacén" icono={Warehouse} detalle="Saldo actual de las órdenes con mercadería" {...tarjeta('unidades')} />
            <TarjetaIndicador etiqueta="Sin ficha de envío" icono={AlertTriangle} detalle="Con saldo, falta la ficha de envío" {...tarjeta('sin_envio')} />
            <TarjetaIndicador etiqueta="Sin ingreso registrado" icono={PackageX} detalle="Recibidas sin movimiento" {...tarjeta('sin_ingreso')} />
            <TarjetaIndicador etiqueta="Despachadas" icono={PackageCheck} detalle="Saldo en cero" {...tarjeta('despachadas')} />
          </div>
          <Tarjeta titulo="Saldo por orden">
            <BarraFiltros f={f} placeholder="Buscar orden, producto o ubicación" />
            <Tabla columnas={columnasSaldo} filas={f.filtrados} cargando={lista.cargando}
              vacio={f.activos ? 'Ninguna orden coincide con los filtros.' : 'Sin mercadería en almacén.'} />
          </Tarjeta>
          <Tarjeta titulo="Movimientos recientes" acciones={ind && <span className="text-xs text-texto-suave">{ind.ingresos} ingresos · {ind.salidas} salidas en total</span>}>
            <BarraFiltros f={fm} placeholder="Buscar movimiento u orden" />
            <Tabla columnas={columnasMov} filas={fm.filtrados} cargando={lista.cargando}
              vacio={fm.activos ? 'Ningún movimiento coincide con los filtros.' : 'Aún no hay movimientos.'} />
          </Tarjeta>
        </div>
      )}
      <ModalMovimiento modal={modal} datos={d} alCerrar={() => setModal(null)}
        alEnviar={(v) => (modal.tipo === 'ingreso' ? registrarIngreso(v) : registrarSalida(modal.orden.id, v))} />
    </div>
  )
}

function ModalMovimiento({ modal, datos, alCerrar, alEnviar }) {
  const [v, setV] = useState({})
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  const ingreso = modal?.tipo === 'ingreso'
  const ordenes = datos?.ordenes.filter((o) => o.puede_ingresar) ?? []

  useEffect(() => {
    if (!modal) return
    setErrores({})
    setV(ingreso ? { orden_id: ordenes[0]?.id ?? '', cantidad: '', ubicacion_id: datos?.ubicaciones[0]?.id ?? '', detalle: '' } : { cantidad: modal.orden.saldo, detalle: '' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal])

  if (!modal) return null
  const cambiar = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }))
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await alEnviar(v)
    setEnviando(false)
    setErrores(r.errores)
    if (r.ok) alCerrar()
  }

  return (
    <Modal abierto titulo={ingreso ? 'Registrar ingreso a almacén' : `Salida a despacho · ${modal.orden.codigo}`} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-movimiento" cargando={enviando}>{ingreso ? 'Registrar' : 'Registrar salida'}</Boton></>}>
      <form id="form-movimiento" onSubmit={enviar} className="flex flex-col gap-3">
        {ingreso ? (
          <>
            <Campo etiqueta="Orden" error={errores.orden_id}>
              <select className={select} value={v.orden_id ?? ''} onChange={cambiar('orden_id')}>
                {ordenes.map((o) => <option key={o.id} value={o.id}>{o.codigo} · {o.producto}</option>)}
              </select>
            </Campo>
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo etiqueta="Unidades recibidas" type="number" min="1" required value={v.cantidad ?? ''} onChange={cambiar('cantidad')} error={errores.cantidad} />
              <Campo etiqueta="Ubicación" error={errores.ubicacion_id}>
                <select className={select} value={v.ubicacion_id ?? ''} onChange={cambiar('ubicacion_id')}>
                  {datos?.ubicaciones.map((u) => <option key={u.id} value={u.id}>{u.codigo}</option>)}
                </select>
              </Campo>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-texto-suave">Saldo disponible: <b className="text-texto">{modal.orden.saldo}</b> unidades.
              {!modal.orden.con_envio && <span className="block text-aviso">La orden aún no tiene ficha de envío: regístrala en «Embalaje y envío».</span>}</p>
            <Campo etiqueta="Unidades a despachar" type="number" min="1" max={modal.orden.saldo} required value={v.cantidad ?? ''} onChange={cambiar('cantidad')} error={errores.cantidad} />
          </>
        )}
        <Campo etiqueta={ingreso ? 'Observación (opcional)' : 'Detalle del despacho (opcional)'} maxLength={255} value={v.detalle ?? ''} onChange={cambiar('detalle')}
          placeholder={ingreso ? 'Ej.: ingreso complementario' : 'Ej.: bultos 1-4'} error={errores.detalle} />
      </form>
    </Modal>
  )
}
