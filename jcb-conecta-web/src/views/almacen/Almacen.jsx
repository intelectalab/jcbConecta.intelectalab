import { AlertTriangle, ClipboardCheck, PackageX, Plus, Warehouse } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import MapaAlmacen from '../../components/almacen/MapaAlmacen'
import Cargando from '../../components/common/Cargando'
import Campo from '../../components/common/Campo'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Pestanas from '../../components/common/Pestanas'
import Tabla from '../../components/common/Tabla'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import ModalMotivo from '../../components/pagos/ModalMotivo'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { useAlmacen } from '../../hooks/useLogistica'
import { fecha, fechaHora, monto } from '../../utils/formato'
import { MOVIMIENTO_ESTADO } from '../../utils/estados'
import { NombreEmpresa, NombreOrden, NombreProducto } from '../../components/vida/Enlaces'

const select = 'w-full rounded-control border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20'
const claveVariante = (v) => `${v.color ?? ''}|${v.talla ?? ''}`
const nombreVariante = (v) => (v.color || v.talla ? [v.color, v.talla].filter(Boolean).join(' · ') : 'Sin variante')
const conSigno = (n) => (n > 0 ? `+${n.toLocaleString('es-PE')}` : `−${Math.abs(n).toLocaleString('es-PE')}`)

/* Saldo por orden y Kardex (una fila por orden y variante, con su lote): la API filtra, cuenta y envía una página de cada uno. */
const SALDOS = {
  filtros: [
    { clave: 'ubicacion', etiqueta: 'Ubicación', todos: 'Todas las ubicaciones' },
    { clave: 'envio', etiqueta: 'Ficha de envío', todos: 'Con y sin ficha de envío' },
  ],
  tarjetas: ['unidades', 'sin_envio', 'sin_ingreso'],
}
const KARDEX = {
  filtros: [
    { clave: 'producto', etiqueta: 'Producto', todos: 'Todos los productos' },
    { clave: 'orden', etiqueta: 'Pedido', todos: 'Todos los pedidos' },
    { clave: 'saldo', etiqueta: 'Saldo', todos: 'Con y sin saldo' },
  ],
}

/* Movimientos recientes (la API envía los últimos 50). */
const FILTROS_MOV = [
  { clave: 'tipo', etiqueta: 'Tipo', todos: 'Todos los tipos', valor: (m) => m.tipo },
  { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (m) => m.estado },
  { clave: 'ubicacion', etiqueta: 'Ubicación', todos: 'Todas las ubicaciones', valor: (m) => m.ubicacion },
]
const TEXTO_MOV = (m) => [m.codigo, m.orden, m.variante, m.detalle]

/** Almacén e inventario (JCB, F2-3): saldo por orden, Kardex por variante y lote, ajustes y reversos con aprobación. */
export default function Almacen() {
  const [pestana, setPestana] = useState('mapa')
  const [modal, setModal] = useState(null) // { tipo: 'ingreso' | 'salida' | 'ajuste' | 'kardex' | 'revertir' | 'rechazar', ... }
  const abierta = modal?.tipo === 'kardex' ? modal.clave : undefined
  const alm = useAlmacen(SALDOS, KARDEX, { verKardex: pestana === 'kardex', fila: abierta })
  const { lista, kardex } = alm
  const d = lista.datos
  const ind = d?.indicadores
  const { f } = lista
  const { f: fk } = kardex
  const fm = useFiltrosLista(d?.movimientos, { filtros: FILTROS_MOV, texto: TEXTO_MOV })
  const pendientes = useMemo(() => (d?.por_aprobar ?? []).flatMap((k) => k.movimientos.filter((m) => m.estado === MOVIMIENTO_ESTADO.POR_APROBAR)
    .map((m) => ({ ...m, fila: k }))), [d])
  const tarjeta = (clave) => ({
    valor: d ? f.conteos[clave].toLocaleString('es-PE') : '—', activa: pestana === 'saldo' && f.tarjeta === clave,
    alSeleccionar: () => { setPestana('saldo'); f.elegirTarjeta(clave) },
  })
  // La variante abierta puede no estar en la página: la API la envía aparte, siempre al día.
  const filaKardex = abierta && [kardex.datos?.elegida, ...(kardex.datos?.kardex ?? []), ...(d?.por_aprobar ?? [])].find((k) => k?.clave === abierta)
  const conValor = ind?.con_valor

  const columnasSaldo = [
    { clave: 'codigo', titulo: 'Orden', render: (o) => <><b className="whitespace-nowrap">{o.codigo}</b>{o.lote && <div className="text-xs text-texto-suave">Lote {o.lote}</div>}</> },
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
  const columnasKardex = [
    { clave: 'orden', titulo: 'Pedido', render: (k) => <NombreOrden id={k.orden_id} className="whitespace-nowrap font-bold">{k.orden}</NombreOrden> },
    { clave: 'producto', titulo: 'Producto', render: (k) => <><NombreProducto id={k.producto_id}>{k.producto}</NombreProducto><div className="text-xs text-texto-suave"><NombreEmpresa tipo="fabricante" id={k.fabricante_id}>{k.fabricante}</NombreEmpresa></div></> },
    { clave: 'variante', titulo: 'Talla y color' },
    { clave: 'lote', titulo: 'Lote', render: (k) => k.lote ?? '—' },
    { clave: 'ingresos', titulo: 'Ingresos', className: 'text-right' },
    { clave: 'salidas', titulo: 'Salidas', className: 'text-right' },
    { clave: 'saldo', titulo: 'Saldo', className: 'text-right', render: (k) => <><b>{k.saldo}</b>{k.por_aprobar > 0 && <div><Insignia>Por aprobar</Insignia></div>}</> },
    ...(conValor ? [{ clave: 'valor', titulo: 'Valor JCB', className: 'whitespace-nowrap text-right', render: (k) => (k.valor === null ? '—' : monto(k.valor)) }] : []),
    {
      clave: 'accion', titulo: '', className: 'whitespace-nowrap text-right', render: (k) => (
        <div className="flex justify-end gap-2">
          <Boton tamano="sm" variante="secundario" onClick={() => setModal({ tipo: 'kardex', clave: k.clave })}>Ver Kardex</Boton>
          {d.puede_editar && <Boton tamano="sm" variante="secundario" onClick={() => setModal({ tipo: 'ajuste', fila: k })}>Ajustar</Boton>}
        </div>
      ),
    },
  ]
  const columnasMov = [
    { clave: 'codigo', titulo: 'N.º' },
    { clave: 'fecha', titulo: 'Fecha', render: (m) => fecha(m.fecha) },
    { clave: 'orden', titulo: 'Pedido', render: (m) => <span className="whitespace-nowrap">{m.orden}</span> },
    { clave: 'variante', titulo: 'Talla y color' },
    { clave: 'tipo', titulo: 'Tipo', render: (m) => <><Insignia>{m.tipo}</Insignia>{m.estado !== MOVIMIENTO_ESTADO.APLICADO && <div className="mt-1"><Insignia>{m.estado}</Insignia></div>}</> },
    { clave: 'ubicacion', titulo: 'Ubicación' },
    { clave: 'cantidad', titulo: 'Unidades', className: 'text-right', render: (m) => conSigno(m.cantidad) },
    { clave: 'detalle', titulo: 'Detalle', render: (m) => <span className="text-xs text-texto-suave">{m.detalle}</span> },
  ]

  return (
    <div>
      <EncabezadoPagina titulo="Almacén e inventario"
        descripcion="Mercadería recibida en JCB por pedido, talla, color y lote. Cada movimiento queda en el Kardex; los ajustes piden motivo y se pueden revertir, y los aprueba otra persona con nivel «Aprobar»."
        acciones={<><BotonActualizar alActualizar={alm.recargar} cargando={lista.cargando} />
          <Boton icono={Plus} disabled={!d?.admite_ingresos} onClick={() => setModal({ tipo: 'ingreso' })}>Registrar ingreso</Boton></>} />
      {lista.error ? <MensajeError mensaje={lista.error} alReintentar={lista.recargar} /> : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Unidades en almacén" icono={Warehouse} detalle="Saldo actual de las órdenes con mercadería" {...tarjeta('unidades')} />
            <TarjetaIndicador etiqueta="Sin ficha de envío" icono={AlertTriangle} detalle="Con saldo, falta la ficha de envío" {...tarjeta('sin_envio')} />
            <TarjetaIndicador etiqueta="Sin ingreso registrado" icono={PackageX} detalle="Recibidas sin movimiento" {...tarjeta('sin_ingreso')} />
            <TarjetaIndicador etiqueta="Por aprobar" icono={ClipboardCheck} valor={d ? pendientes.length : '—'} activa={pestana === 'aprobar'}
              detalle={conValor ? `Ajustes y reversos · valor JCB ${monto(ind?.valor_jcb ?? 0)}` : 'Ajustes y reversos'} alSeleccionar={() => setPestana('aprobar')} />
          </div>
          <Pestanas activa={pestana} alCambiar={setPestana} opciones={[
            { clave: 'mapa', etiqueta: 'Mapa' },
            { clave: 'saldo', etiqueta: 'Saldo por orden' },
            { clave: 'kardex', etiqueta: 'Kardex' },
            { clave: 'aprobar', etiqueta: `Por aprobar (${pendientes.length})` },
            { clave: 'movimientos', etiqueta: 'Movimientos recientes' },
          ]} />
          {pestana === 'mapa' && (d ? <MapaAlmacen mapa={d.mapa} ubicaciones={d.ubicaciones} /> : <Cargando />)}
          {pestana === 'saldo' && (
            <Tarjeta titulo="Saldo por orden">
              <BarraFiltros f={f} placeholder="Buscar orden, producto, ubicación o lote" />
              <Tabla columnas={columnasSaldo} filas={d?.ordenes} cargando={lista.cargando} paginacion={lista.paginacion} alCambiarPagina={lista.irAPagina}
                vacio={f.activos ? 'Ninguna orden coincide con los filtros.' : 'Sin mercadería en almacén.'} />
            </Tarjeta>
          )}
          {pestana === 'kardex' && (
            <Tarjeta titulo="Kardex por talla, color y lote">
              {kardex.error ? <MensajeError mensaje={kardex.error} alReintentar={kardex.recargar} /> : (
                <>
                  <BarraFiltros f={fk} placeholder="Buscar pedido, producto, talla, color o lote" />
                  <Tabla columnas={columnasKardex} filas={kardex.datos?.kardex} claveFila="clave" cargando={kardex.cargando || !kardex.datos} paginacion={kardex.paginacion} alCambiarPagina={kardex.irAPagina}
                    vacio={fk.activos ? 'Ninguna variante coincide con los filtros.' : 'Aún no hay movimientos en el Kardex.'} />
                </>
              )}
            </Tarjeta>
          )}
          {pestana === 'aprobar' && (
            <Tarjeta titulo="Ajustes y reversos por aprobar">
              <BandejaPorAprobar pendientes={pendientes} alAprobar={(m) => alm.aprobar(m.id)} alRechazar={(m) => setModal({ tipo: 'rechazar', movimiento: m })}
                alVer={(m) => setModal({ tipo: 'kardex', clave: m.fila.clave })} />
            </Tarjeta>
          )}
          {pestana === 'movimientos' && (
            <Tarjeta titulo="Movimientos recientes" acciones={ind && <span className="text-xs text-texto-suave">{ind.ingresos} ingresos · {ind.salidas} salidas en total</span>}>
              <BarraFiltros f={fm} placeholder="Buscar movimiento, pedido o variante" />
              <Tabla columnas={columnasMov} filas={fm.filtrados} cargando={lista.cargando}
                vacio={fm.activos ? 'Ningún movimiento coincide con los filtros.' : 'Aún no hay movimientos.'} />
            </Tarjeta>
          )}
        </div>
      )}
      {(modal?.tipo === 'ingreso' || modal?.tipo === 'salida') && (
        <ModalMovimiento modal={modal} datos={d} cargarOrdenes={alm.ordenesPorIngresar} alCerrar={() => setModal(null)}
          alEnviar={(v) => (modal.tipo === 'ingreso' ? alm.registrarIngreso(v) : alm.registrarSalida(modal.orden.id, v))} />
      )}
      {modal?.tipo === 'ajuste' && <ModalAjuste fila={modal.fila} alCerrar={() => setModal(null)} alEnviar={alm.ajustar} />}
      {filaKardex && (
        <ModalKardex fila={filaKardex} puedeEditar={d.puede_editar} alCerrar={() => setModal(null)}
          alRevertir={(m) => setModal({ tipo: 'revertir', movimiento: m, volver: filaKardex.clave })}
          alAprobar={(m) => alm.aprobar(m.id)} alRechazar={(m) => setModal({ tipo: 'rechazar', movimiento: m, volver: filaKardex.clave })} />
      )}
      {modal?.tipo === 'revertir' && (
        <ModalMotivo titulo={`Revertir ${modal.movimiento.codigo}`} etiqueta="Motivo del reverso" boton="Enviar a aprobación" variante="primario" minimo={5}
          descripcion={`Se creará un movimiento inverso de ${conSigno(-modal.movimiento.cantidad)} u. Cuenta en el saldo cuando lo apruebe otra persona con nivel «Aprobar».`}
          ayuda="Ej.: el conteo del ingreso estaba mal." alConfirmar={(motivo) => alm.revertir(modal.movimiento.id, motivo)}
          alCerrar={() => setModal({ tipo: 'kardex', clave: modal.volver })} />
      )}
      {modal?.tipo === 'rechazar' && (
        <ModalMotivo titulo={`Rechazar ${modal.movimiento.codigo}`} alConfirmar={(motivo) => alm.rechazar(modal.movimiento.id, motivo)}
          descripcion={`${modal.movimiento.tipo} de ${conSigno(modal.movimiento.cantidad)} u. · ${modal.movimiento.motivo ?? ''}`}
          alCerrar={() => setModal(modal.volver ? { tipo: 'kardex', clave: modal.volver } : null)} />
      )}
    </div>
  )
}

/** Ajustes y reversos que esperan aprobación. Quien los pidió no los aprueba (P-47). */
function BandejaPorAprobar({ pendientes, alAprobar, alRechazar, alVer }) {
  if (!pendientes.length) return <p className="text-sm text-texto-suave">No hay ajustes ni reversos por aprobar.</p>
  return (
    <ul className="divide-y divide-borde">
      {pendientes.map((m) => (
        <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="text-sm">
            <div className="font-medium">{m.codigo} · {m.tipo}{m.revierte ? ` de ${m.revierte}` : ''} · {m.fila.orden} · {m.fila.variante}</div>
            <div className="text-texto-suave">{m.motivo}</div>
            <div className="text-xs text-texto-suave">Pidió {m.registrado_por ?? '—'} el {fecha(m.fecha)}{m.propio && ' (tú: otra persona debe aprobarlo)'}</div>
          </div>
          <div className="flex items-center gap-2">
            <b className={m.cantidad > 0 ? 'text-exito' : 'text-peligro'}>{conSigno(m.cantidad)} u.</b>
            {m.puedo_decidir && <><Boton tamano="sm" onClick={() => alAprobar(m)}>Aprobar</Boton>
              <Boton tamano="sm" variante="secundario" onClick={() => alRechazar(m)}>Rechazar</Boton></>}
            <Boton tamano="sm" variante="secundario" onClick={() => alVer(m)}>Ver Kardex</Boton>
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Kardex de una variante: cada movimiento con su saldo acumulado; los aplicados se pueden revertir. */
function ModalKardex({ fila, puedeEditar, alCerrar, alRevertir, alAprobar, alRechazar }) {
  const columnas = [
    { clave: 'codigo', titulo: 'N.º' },
    { clave: 'fecha', titulo: 'Fecha', render: (m) => fecha(m.fecha) },
    {
      clave: 'tipo', titulo: 'Movimiento', render: (m) => (
        <div className={m.revertido_por && m.reverso_estado === MOVIMIENTO_ESTADO.APLICADO ? 'opacity-60' : ''}>
          <Insignia>{m.tipo}</Insignia>{m.revierte && <span className="text-xs"> de {m.revierte}</span>}
          <div className="text-xs text-texto-suave">{m.motivo ?? m.detalle}{m.ubicacion && ` · ${m.ubicacion}`}</div>
          <div className="text-xs text-texto-suave">{m.registrado_por}{m.decidido_por && ` · ${m.estado === MOVIMIENTO_ESTADO.RECHAZADO ? 'Rechazó' : 'Aprobó'} ${m.decidido_por} ${fechaHora(m.decidido_at)}`}</div>
          {m.motivo_rechazo && <div className="text-xs text-peligro">{m.motivo_rechazo}</div>}
        </div>
      ),
    },
    { clave: 'cantidad', titulo: 'Cant.', className: 'text-right', render: (m) => <span className={m.estado !== MOVIMIENTO_ESTADO.APLICADO ? 'text-texto-suave line-through' : m.cantidad > 0 ? 'text-exito' : 'text-peligro'}>{conSigno(m.cantidad)}</span> },
    { clave: 'saldo', titulo: 'Saldo', className: 'text-right', render: (m) => <b>{m.saldo}</b> },
    {
      clave: 'accion', titulo: '', className: 'whitespace-nowrap text-right', render: (m) => {
        if (m.estado === MOVIMIENTO_ESTADO.POR_APROBAR) {
          return m.puedo_decidir
            ? <div className="flex justify-end gap-1"><Boton tamano="sm" onClick={() => alAprobar(m)}>Aprobar</Boton><Boton tamano="sm" variante="secundario" onClick={() => alRechazar(m)}>Rechazar</Boton></div>
            : <Insignia>Por aprobar</Insignia>
        }
        if (m.estado === MOVIMIENTO_ESTADO.RECHAZADO) return <Insignia>Rechazado</Insignia>
        if (m.revertido_por) return <Insignia>{m.reverso_estado === MOVIMIENTO_ESTADO.APLICADO ? 'Revertido' : 'Por aprobar'}</Insignia>
        return m.puede_revertir && puedeEditar ? <Boton tamano="sm" variante="secundario" onClick={() => alRevertir(m)}>Revertir</Boton> : null
      },
    },
  ]
  return (
    <Modal abierto titulo={`Kardex · ${fila.orden} · ${fila.variante}`} alCerrar={alCerrar} ancho="max-w-4xl"
      pie={<Boton onClick={alCerrar}>Cerrar</Boton>}>
      <p className="mb-3 text-sm text-texto-suave">
        {fila.producto} · Lote {fila.lote ?? '—'} · Saldo actual <b className="text-texto">{fila.saldo} u.</b>
        {fila.valor !== null && <> · Valor JCB {monto(fila.valor)}</>}
      </p>
      <Tabla tabular columnas={columnas} filas={fila.movimientos} vacio="Sin movimientos." />
    </Modal>
  )
}

/** Ajuste de inventario (+ entrada / − salida) con motivo: espera la aprobación. */
function ModalAjuste({ fila, alCerrar, alEnviar }) {
  const [v, setV] = useState({ cantidad: '', motivo: '' })
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await alEnviar({ orden_id: fila.orden_id, color: fila.color, talla: fila.talla, cantidad: Number(v.cantidad), motivo: v.motivo })
    setEnviando(false)
    setErrores(r.errores)
    if (r.ok) alCerrar()
  }
  return (
    <Modal abierto titulo="Ajuste de inventario (requiere autorización)" alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-ajuste" cargando={enviando}>Enviar a aprobación</Boton></>}>
      <form id="form-ajuste" onSubmit={enviar} className="flex flex-col gap-3">
        <p className="text-sm text-texto-suave">{fila.orden} · {fila.producto} · {fila.variante} · Lote {fila.lote ?? '—'} · Saldo {fila.saldo} u.</p>
        <Campo etiqueta="Cantidad (+ entrada / − salida)" type="number" required step="1" value={v.cantidad} onChange={(e) => setV((x) => ({ ...x, cantidad: e.target.value }))}
          error={errores.cantidad} ayuda="Cuenta en el saldo cuando lo aprueba otra persona con nivel «Aprobar» en Almacén." />
        <Campo etiqueta="Motivo" required minLength={5} maxLength={255} placeholder="Ej.: merma por humedad" value={v.motivo}
          onChange={(e) => setV((x) => ({ ...x, motivo: e.target.value }))} error={errores.motivo} />
      </form>
    </Modal>
  )
}

/** Ingreso adicional o salida a despacho, con las unidades de cada talla y color. */
function ModalMovimiento({ modal, datos, cargarOrdenes, alCerrar, alEnviar }) {
  const [ordenes, setOrdenes] = useState(null) // null: cargando
  const [v, setV] = useState({})
  const [lineas, setLineas] = useState({})
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  const ingreso = modal.tipo === 'ingreso'
  const orden = ingreso ? ordenes?.find((o) => String(o.id) === String(v.orden_id)) : modal.orden

  useEffect(() => {
    setErrores({})
    setV(ingreso ? { orden_id: '', ubicacion_id: datos?.ubicaciones[0]?.id ?? '', detalle: '' } : { detalle: '' })
    if (!ingreso) return undefined
    let vigente = true
    cargarOrdenes().then((l) => {
      if (!vigente) return
      setOrdenes(l)
      setV((x) => ({ ...x, orden_id: l[0]?.id ?? '' }))
    })
    return () => { vigente = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal])
  useEffect(() => {
    // Ingreso: lo que falta por ingresar de cada variante. Salida: todo el saldo.
    setLineas(Object.fromEntries((orden?.variantes ?? []).map((x) => [claveVariante(x), ingreso ? Math.max(0, x.cantidad - x.ingresado) : x.saldo])))
  }, [orden, ingreso])

  const cambiar = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }))
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await alEnviar({ ...v, lineas: (orden?.variantes ?? []).map((x) => ({ color: x.color, talla: x.talla, cantidad: Number(lineas[claveVariante(x)]) || 0 })) })
    setEnviando(false)
    setErrores(r.errores)
    if (r.ok) alCerrar()
  }

  return (
    <Modal abierto titulo={ingreso ? 'Registrar ingreso a almacén' : `Salida a despacho · ${modal.orden.codigo}`} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-movimiento" cargando={enviando} disabled={ingreso && !orden}>{ingreso ? 'Registrar' : 'Registrar salida'}</Boton></>}>
      <form id="form-movimiento" onSubmit={enviar} className="flex flex-col gap-3">
        {ingreso ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo etiqueta="Orden" error={errores.orden_id}>
              <select className={select} value={v.orden_id ?? ''} onChange={cambiar('orden_id')}>
                {!ordenes && <option value="">Cargando…</option>}
                {ordenes?.map((o) => <option key={o.id} value={o.id}>{o.codigo} · {o.producto}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Ubicación" error={errores.ubicacion_id}>
              <select className={select} value={v.ubicacion_id ?? ''} onChange={cambiar('ubicacion_id')}>
                {datos?.ubicaciones.map((u) => <option key={u.id} value={u.id}>{u.codigo}</option>)}
              </select>
            </Campo>
          </div>
        ) : (
          <p className="text-sm text-texto-suave">Saldo disponible: <b className="text-texto">{modal.orden.saldo}</b> unidades.
            {!modal.orden.con_envio && <span className="block text-aviso">La orden aún no tiene ficha de envío: regístrala en «Embalaje y envío».</span>}</p>
        )}
        <fieldset>
          <legend className="mb-1 text-sm font-medium">{ingreso ? 'Unidades recibidas' : 'Unidades a despachar'}</legend>
          <div className="flex flex-col gap-2">
            {(orden?.variantes ?? []).map((x) => (
              <label key={claveVariante(x)} className="flex items-center justify-between gap-2 rounded-control border border-borde px-3 py-1.5 text-sm">
                <span>{nombreVariante(x)} <span className="text-texto-suave">· {ingreso ? `pedidas ${x.cantidad}, ingresaron ${x.ingresado}` : `saldo ${x.saldo}`}</span></span>
                <input type="number" min="0" max={ingreso ? x.cantidad : x.saldo} className="w-24 rounded-control border border-borde px-2 py-1 text-right"
                  aria-label={`Unidades de ${nombreVariante(x)}`} value={lineas[claveVariante(x)] ?? ''} onChange={(e) => setLineas((l) => ({ ...l, [claveVariante(x)]: e.target.value }))} />
              </label>
            ))}
          </div>
          {(errores.cantidad || errores.lineas) && <p className="mt-1 text-xs text-peligro" role="alert">{errores.cantidad || errores.lineas}</p>}
        </fieldset>
        <Campo etiqueta={ingreso ? 'Observación (opcional)' : 'Detalle del despacho (opcional)'} maxLength={255} value={v.detalle ?? ''} onChange={cambiar('detalle')}
          placeholder={ingreso ? 'Ej.: ingreso complementario' : 'Ej.: bultos 1-4'} error={errores.detalle} />
      </form>
    </Modal>
  )
}
