import { AlertTriangle, PackageCheck, Truck, Warehouse } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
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
import { useAuth } from '../../context/AuthContext'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import useRecepcion from '../../hooks/useRecepcion'
import { fecha, monto } from '../../utils/formato'
import { RECEPCION } from '../../utils/estados'
import { NombreEmpresa, NombreOrden, NombreProducto } from '../../components/vida/Enlaces'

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

/** Recepción e inspección (JCB, F2-3): órdenes despachadas por recibir, su inspección y el estado logístico de cada orden. */
export default function Recepcion() {
  const rec = useRecepcion()
  const r = rec.lista
  const [orden, setOrden] = useState(null)
  const f = useFiltrosLista(r.datos?.ordenes, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: r.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  const columnas = [
    { clave: 'codigo', titulo: 'Orden', render: (o) => <NombreOrden id={o.id} className="whitespace-nowrap font-bold">{o.codigo}</NombreOrden> },
    { clave: 'empresas', titulo: 'Fabricante / comprador', render: (o) => <><NombreEmpresa tipo="fabricante" id={o.fabricante_id}>{o.fabricante}</NombreEmpresa><div className="text-xs text-texto-suave"><NombreEmpresa tipo="comprador" id={o.comprador_id}>{o.comprador}</NombreEmpresa></div></> },
    { clave: 'producto', titulo: 'Producto', render: (o) => <><NombreProducto id={o.producto_id}>{o.producto}</NombreProducto><div className="text-xs text-texto-suave">{o.cantidad.toLocaleString('es-PE')} u.</div></> },
    { clave: 'avance', titulo: 'Avance', render: (o) => <BarraAvance hito={o.hito} ancho="w-24" /> },
    { clave: 'logistica', titulo: 'Estado logístico', render: (o) => <>{o.logistica}{o.despacho && <div className="text-xs text-texto-suave">Despachado {fecha(o.despacho)}</div>}</> },
    { clave: 'recepcion', titulo: 'Recepción e inspección', render: (o) => (o.recepcion ? <CeldaInspeccion recepcion={o.recepcion} inspeccion={o.inspeccion} /> : '—') },
    { clave: 'entrega', titulo: 'Entrega prom.', render: (o) => fecha(o.entrega_prometida) },
    { clave: 'accion', titulo: '', className: 'text-right', render: (o) => (o.puede_recibir ? <Boton tamano="sm" onClick={() => setOrden(o)}>Registrar recepción</Boton> : null) },
  ]

  return (
    <div>
      <EncabezadoPagina titulo="Recepción e inspección" descripcion="Registra la mercadería despachada desde Gamarra al llegar al almacén de JCB, con su control de calidad. La recepción marca el hito «Recibido en JCB», crea el lote y registra el ingreso al almacén por talla y color."
        acciones={<BotonActualizar alActualizar={r.recargar} cargando={r.cargando} />} />
      {r.error ? <MensajeError mensaje={r.error} alReintentar={r.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Por recibir" icono={Truck} detalle="Despachadas, en tránsito a JCB" {...tarjeta('por_recibir')} />
            <TarjetaIndicador etiqueta="En almacén" icono={Warehouse} detalle="Recibidas, listas para envío" {...tarjeta('en_almacen')} />
            <TarjetaIndicador etiqueta="Entregadas" icono={PackageCheck} detalle="Ya en manos del comprador" {...tarjeta('entregadas')} />
            <TarjetaIndicador etiqueta="Con observaciones" icono={AlertTriangle} detalle="Faltan unidades o un control no conforme" {...tarjeta('con_observaciones')} />
          </div>
          <BarraFiltros f={f} placeholder="Buscar orden, empresa o producto" />
          <Tabla columnas={columnas} filas={f.filtrados} cargando={r.cargando}
            vacio={f.activos ? 'Ninguna orden coincide con los filtros.' : 'Aún no hay órdenes despachadas.'} />
        </>
      )}
      <ModalRecepcion orden={orden} ubicaciones={r.datos?.ubicaciones ?? []} puntos={r.datos?.puntos_control ?? []} responsables={r.datos?.responsables ?? []}
        alCerrar={() => setOrden(null)} alRegistrar={rec.registrar} />
    </div>
  )
}

/** Resultado de la recepción con su inspección: lote, unidades, controles no conformes, reclamo y ajuste propuesto. */
function CeldaInspeccion({ recepcion, inspeccion }) {
  return (
    <>
      <Insignia>{recepcion.estado}</Insignia>
      <div className="text-xs text-texto-suave">{recepcion.lote ? `Lote ${recepcion.lote} · ` : ''}{fecha(recepcion.fecha)} · {recepcion.bultos} bultos · {Number(recepcion.peso_kg).toLocaleString('es-PE')} kg</div>
      {inspeccion && (
        <div className="text-xs text-texto-suave">
          Recibido {inspeccion.recibidas.toLocaleString('es-PE')} de {inspeccion.esperadas.toLocaleString('es-PE')} u.
          {inspeccion.diferencia !== 0 && <span className="text-peligro"> (faltan {Math.abs(inspeccion.diferencia).toLocaleString('es-PE')})</span>}
          {inspeccion.responsable && <> · {inspeccion.responsable}</>}
          {inspeccion.no_conformes.length > 0 && <div>No conforme: {inspeccion.no_conformes.join(', ')}</div>}
          {inspeccion.caso && <div><Link className="text-primario hover:underline" to={`/casos/${inspeccion.caso.id}`}>Reclamo {inspeccion.caso.codigo}</Link> · {inspeccion.caso.estado}</div>}
          {inspeccion.ajuste && <div>Ajuste {inspeccion.ajuste.codigo}: {inspeccion.ajuste.monto < 0 ? `− ${monto(-inspeccion.ajuste.monto)}` : monto(inspeccion.ajuste.monto)} · {inspeccion.ajuste.estado}</div>}
        </div>
      )}
    </>
  )
}

const claveVariante = (v) => `${v.color ?? ''}|${v.talla ?? ''}`
const nombreVariante = (v) => (v.color || v.talla ? [v.color, v.talla].filter(Boolean).join(' · ') : 'Sin variante')
const SELECT = 'w-full rounded-control border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20'

/**
 * Recepción con inspección (P-53): unidades recibidas por variante, control de calidad por punto y responsable.
 * El estado se calcula: «Con observaciones» si faltan unidades o un punto no es conforme.
 */
function ModalRecepcion({ orden, ubicaciones, puntos, responsables, alCerrar, alRegistrar }) {
  const { usuario } = useAuth()
  const [datos, setDatos] = useState({})
  const [unidades, setUnidades] = useState({})
  const [controles, setControles] = useState({})
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  useEffect(() => {
    if (!orden) return
    setDatos({ fecha: hoy(), bultos: '', peso_kg: '', observaciones: '', ubicacion_id: ubicaciones[0]?.id ?? '', responsable_id: '' })
    setUnidades(Object.fromEntries(orden.variantes.map((v) => [claveVariante(v), v.cantidad])))
    setControles(Object.fromEntries(puntos.map((p) => [p.id, { conforme: true, nota: '' }])))
    setErrores({})
  }, [orden]) // eslint-disable-line react-hooks/exhaustive-deps
  const cambiar = (k) => (e) => setDatos((d) => ({ ...d, [k]: e.target.value }))

  const resultado = useMemo(() => {
    if (!orden) return null
    const recibidas = orden.variantes.reduce((t, v) => t + (Number(unidades[claveVariante(v)]) || 0), 0)
    const noConformes = puntos.filter((p) => controles[p.id] && !controles[p.id].conforme).map((p) => p.nombre)
    const faltan = orden.cantidad - recibidas
    return { recibidas, faltan, noConformes, observaciones: faltan !== 0 || noConformes.length > 0 }
  }, [orden, unidades, controles, puntos])

  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await alRegistrar(orden.id, {
      ...datos,
      responsable_id: datos.responsable_id || null,
      variantes: orden.variantes.map((v) => ({ color: v.color, talla: v.talla, cantidad: Number(unidades[claveVariante(v)]) || 0 })),
      puntos: puntos.map((p) => ({ punto_control_id: p.id, conforme: controles[p.id]?.conforme ?? true, nota: controles[p.id]?.nota || null })),
    })
    setEnviando(false)
    setErrores(r.errores)
    if (r.ok) alCerrar()
  }

  return (
    <Modal abierto={Boolean(orden)} titulo={`Registrar recepción e inspección · ${orden?.codigo ?? ''}`} alCerrar={alCerrar} ancho="max-w-2xl"
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-recepcion" cargando={enviando}>Registrar inspección</Boton></>}>
      <form id="form-recepcion" onSubmit={enviar} className="grid gap-3 sm:grid-cols-2">
        <p className="text-sm text-texto-suave sm:col-span-2">{orden?.producto} · {orden?.cantidad?.toLocaleString('es-PE')} u. · {orden?.fabricante}</p>
        <Campo etiqueta="Fecha de recepción" type="date" required max={hoy()} value={datos.fecha ?? ''} onChange={cambiar('fecha')} error={errores.fecha} />
        <Campo etiqueta="Responsable" error={errores.responsable_id}>
          <select className={SELECT} value={datos.responsable_id ?? ''} onChange={cambiar('responsable_id')}>
            <option value="">Yo</option>
            {responsables.filter((u) => u.id !== usuario?.id).map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Bultos" type="number" min="1" required value={datos.bultos ?? ''} onChange={cambiar('bultos')} error={errores.bultos} />
        <Campo etiqueta="Peso (kg)" type="number" min="0.01" step="0.01" required value={datos.peso_kg ?? ''} onChange={cambiar('peso_kg')} error={errores.peso_kg} />
        <Campo etiqueta="Ubicación en almacén" error={errores.ubicacion_id}>
          <select className={SELECT} value={datos.ubicacion_id ?? ''} onChange={cambiar('ubicacion_id')}>
            {ubicaciones.map((u) => <option key={u.id} value={u.id}>{u.codigo}</option>)}
          </select>
        </Campo>

        <fieldset className="sm:col-span-2">
          <legend className="mb-1 text-sm font-medium">Cantidad recibida (unidades)</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {orden?.variantes.map((v) => (
              <label key={claveVariante(v)} className="flex items-center justify-between gap-2 rounded-control border border-borde px-3 py-1.5 text-sm">
                <span>{nombreVariante(v)} <span className="text-texto-suave">· pedidas {v.cantidad.toLocaleString('es-PE')}</span></span>
                <input type="number" min="0" max={v.cantidad} required className="w-24 rounded-control border border-borde px-2 py-1 text-right"
                  aria-label={`Unidades recibidas de ${nombreVariante(v)}`} value={unidades[claveVariante(v)] ?? ''}
                  onChange={(e) => setUnidades((u) => ({ ...u, [claveVariante(v)]: e.target.value }))} />
              </label>
            ))}
          </div>
          {(errores.unidades || errores.variantes) && <p className="mt-1 text-xs text-peligro" role="alert">{errores.unidades || errores.variantes}</p>}
        </fieldset>

        <fieldset className="sm:col-span-2">
          <legend className="mb-1 text-sm font-medium">Control de calidad</legend>
          <div className="flex flex-col gap-2">
            {puntos.map((p) => {
              const c = controles[p.id] ?? { conforme: true, nota: '' }
              const poner = (cambio) => setControles((x) => ({ ...x, [p.id]: { ...c, ...cambio } }))
              return (
                <div key={p.id} className="rounded-control border border-borde px-3 py-2">
                  <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" className="mt-1" checked={c.conforme} onChange={(e) => poner({ conforme: e.target.checked })} />
                    <span><span className="font-medium">{p.nombre} conforme</span>{p.descripcion && <span className="block text-xs text-texto-suave">{p.descripcion}</span>}</span>
                  </label>
                  {!c.conforme && (
                    <input className="mt-2 w-full rounded-control border border-borde px-2 py-1 text-sm" required maxLength={300} placeholder="Qué no es conforme"
                      aria-label={`Qué no es conforme en ${p.nombre}`} value={c.nota} onChange={(e) => poner({ nota: e.target.value })} />
                  )}
                </div>
              )
            })}
          </div>
          {errores.puntos && <p className="mt-1 text-xs text-peligro" role="alert">{errores.puntos}</p>}
        </fieldset>

        {resultado && (
          <div className={`rounded-control border p-3 text-sm sm:col-span-2 ${resultado.observaciones ? 'border-aviso bg-aviso-fondo' : 'border-borde bg-superficie-alt'}`} role="status">
            <div className="font-medium">Resultado: {resultado.observaciones ? RECEPCION.CON_OBSERVACIONES : RECEPCION.CONFORME}</div>
            <div className="text-texto-suave">
              Recibidas {resultado.recibidas.toLocaleString('es-PE')} de {orden.cantidad.toLocaleString('es-PE')} u.
              {resultado.faltan > 0 && ` · faltan ${resultado.faltan.toLocaleString('es-PE')}`}
              {resultado.noConformes.length > 0 && ` · No conforme: ${resultado.noConformes.join(', ')}`}
            </div>
            {resultado.observaciones && (
              <div className="mt-1 text-xs text-texto-suave">Se abrirá un reclamo de JCB en la orden{resultado.faltan > 0 ? ' y se propondrá un ajuste al saldo del fabricante por las unidades que faltan (lo aprueba Finanzas)' : ''}.</div>
            )}
          </div>
        )}
        <Campo className="sm:col-span-2" etiqueta="Observaciones (opcional)" como="textarea" rows={2} maxLength={1000}
          value={datos.observaciones ?? ''} onChange={cambiar('observaciones')} error={errores.observaciones} />
      </form>
    </Modal>
  )
}
