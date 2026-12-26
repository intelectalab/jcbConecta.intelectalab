import { CheckCircle2, Clock, FileText, PackageOpen, Plus, Ship, Trash2, Upload } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Campo from '../../components/common/Campo'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Pestanas from '../../components/common/Pestanas'
import Tabla from '../../components/common/Tabla'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import LineaTramos from '../../components/exportacion/LineaTramos'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { useExportacion } from '../../hooks/useLogistica'
import { fecha } from '../../utils/formato'
import { CONSOLIDADO } from '../../utils/estados'
import { NombreEmpresa, NombreOrden, NombreProducto } from '../../components/vida/Enlaces'

const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' })
const SELECT = 'w-full rounded-control border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20'
const normalizar = (t) => (t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
const numero = (v) => (v === null || v === undefined || v === '' ? '—' : Number(v).toLocaleString('es-PE'))

const FILTROS = [
  { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (c) => c.estado },
  { clave: 'via', etiqueta: 'Vía', todos: 'Todas las vías', valor: (c) => c.via },
  { clave: 'destino', etiqueta: 'Destino', todos: 'Todos los destinos', valor: (c) => c.destino },
]
const TARJETAS = [
  { clave: 'preparacion', prueba: (c) => c.estado === CONSOLIDADO.EN_PREPARACION },
  { clave: 'transito', prueba: (c) => c.estado === CONSOLIDADO.EN_TRANSITO },
  { clave: 'entregados', prueba: (c) => c.estado === CONSOLIDADO.ENTREGADO },
]
const TEXTO = (c) => [c.codigo, c.destino, c.transportista, c.guia, ...c.ordenes.flatMap((o) => [o.codigo, o.comprador])]
const FILTROS_DISP = [
  { clave: 'ciudad', etiqueta: 'Destino', todos: 'Todos los destinos', valor: (o) => o.ciudad },
  { clave: 'comprador', etiqueta: 'Comprador', todos: 'Todos los compradores', valor: (o) => o.comprador },
]
const TEXTO_DISP = (o) => [o.codigo, o.comprador, o.fabricante, o.producto, o.ciudad]

/** Consolidación y exportación (JCB, F2-4): consolidados, órdenes por consolidar, documentos y tracking por tramos (P-55, P-56). */
export default function Exportacion() {
  const ex = useExportacion()
  const { lista } = ex
  const d = lista.datos
  const [pestana, setPestana] = useState('consolidados')
  const [modal, setModal] = useState(null) // { tipo: 'crear' } | { tipo: 'detalle', id }
  const f = useFiltrosLista(d?.consolidados, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const fd = useFiltrosLista(d?.disponibles, { filtros: FILTROS_DISP, texto: TEXTO_DISP })
  const tarjeta = (clave) => ({ valor: d ? f.conteos[clave] : '—', activa: pestana === 'consolidados' && f.tarjeta === clave,
    alSeleccionar: () => { setPestana('consolidados'); f.elegirTarjeta(clave) } })
  const detalle = modal?.tipo === 'detalle' ? d?.consolidados.find((c) => c.id === modal.id) : null

  const columnas = [
    { clave: 'codigo', titulo: 'Consolidado', render: (c) => <><b>{c.codigo}</b><div className="text-xs text-texto-suave">{fecha(c.creado)}</div></> },
    { clave: 'via', titulo: 'Vía · destino', render: (c) => <>{c.via}<div className="text-xs text-texto-suave">{c.destino}</div></> },
    { clave: 'ordenes', titulo: 'Órdenes', render: (c) => <>{c.ordenes.length}<div className="text-xs text-texto-suave">{c.ordenes.map((o) => o.codigo).join(', ')}</div></> },
    { clave: 'carga', titulo: 'Bultos · kg · m³', className: 'whitespace-nowrap', render: (c) => `${numero(c.bultos)} · ${numero(c.peso_kg)} · ${numero(c.volumen_m3)}` },
    { clave: 'documentos', titulo: 'Documentos', render: (c) => `${c.documentos.filter((x) => x.cargado).length}/${c.documentos.length}` },
    { clave: 'tramo', titulo: 'Tramo actual', render: (c) => <>{c.tramo}<div className="text-xs text-texto-suave">{c.tramo_actual + 1} de {c.tramos.length}</div></> },
    { clave: 'estado', titulo: 'Estado', render: (c) => <Insignia>{c.estado}</Insignia> },
    { clave: 'accion', titulo: '', className: 'text-right', render: (c) => <Boton tamano="sm" variante="secundario" onClick={() => setModal({ tipo: 'detalle', id: c.id })}>Ver</Boton> },
  ]
  const columnasDisp = [
    { clave: 'codigo', titulo: 'Orden', render: (o) => <NombreOrden id={o.id} className="whitespace-nowrap font-bold">{o.codigo}</NombreOrden> },
    { clave: 'comprador', titulo: 'Comprador · destino', render: (o) => <><NombreEmpresa tipo="comprador" id={o.comprador_id}>{o.comprador}</NombreEmpresa><div className="text-xs text-texto-suave">{o.ciudad}</div></> },
    { clave: 'fabricante', titulo: 'Fabricante', render: (o) => <NombreEmpresa tipo="fabricante" id={o.fabricante_id}>{o.fabricante}</NombreEmpresa> },
    { clave: 'producto', titulo: 'Producto', render: (o) => <><NombreProducto id={o.producto_id}>{o.producto}</NombreProducto><div className="text-xs text-texto-suave">{o.cantidad.toLocaleString('es-PE')} u.</div></> },
    { clave: 'carga', titulo: 'Bultos / kg', className: 'whitespace-nowrap text-right', render: (o) => (o.bultos ? `${o.bultos} / ${numero(o.peso_kg)}` : 'Sin embalaje') },
    { clave: 'via', titulo: 'Vía (ficha)', render: (o) => o.via ?? '—' },
  ]

  return (
    <div>
      <EncabezadoPagina titulo="Consolidación y exportación"
        descripcion="Reúne la mercadería de varios fabricantes en una sola expedición a Venezuela, con sus documentos de exportación y el tracking por tramos. Cada comprador sigue solo sus órdenes."
        acciones={<><BotonActualizar alActualizar={lista.recargar} cargando={lista.cargando} />
          {d?.puede_editar && <Boton icono={Plus} disabled={!d.disponibles.length} onClick={() => setModal({ tipo: 'crear' })}>Crear consolidado</Boton>}</>} />
      {lista.error ? <MensajeError mensaje={lista.error} alReintentar={lista.recargar} /> : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Por consolidar" icono={Clock} valor={d ? d.disponibles.length : '—'} detalle="Órdenes recibidas en JCB, sin consolidado"
              activa={pestana === 'disponibles'} alSeleccionar={() => setPestana('disponibles')} />
            <TarjetaIndicador etiqueta="En preparación" icono={PackageOpen} detalle="Aún en el almacén de Lima" {...tarjeta('preparacion')} />
            <TarjetaIndicador etiqueta="En tránsito" icono={Ship} detalle="Salieron, falta la entrega" {...tarjeta('transito')} />
            <TarjetaIndicador etiqueta="Entregados" icono={CheckCircle2} detalle="Todas sus órdenes entregadas" {...tarjeta('entregados')} />
          </div>
          <Pestanas activa={pestana} alCambiar={setPestana} opciones={[
            { clave: 'consolidados', etiqueta: 'Consolidados' },
            { clave: 'disponibles', etiqueta: `Órdenes por consolidar (${d?.disponibles.length ?? 0})` },
          ]} />
          {pestana === 'consolidados' ? (
            <Tarjeta titulo="Consolidados">
              <BarraFiltros f={f} placeholder="Buscar consolidado, orden, comprador o guía" />
              <Tabla columnas={columnas} filas={f.filtrados} cargando={lista.cargando}
                vacio={f.activos ? 'Ningún consolidado coincide con los filtros.' : 'Aún no hay consolidados. Crea el primero con las órdenes recibidas en JCB.'} />
            </Tarjeta>
          ) : (
            <Tarjeta titulo="Órdenes por consolidar">
              <p className="mb-3 text-xs text-texto-suave">Órdenes recibidas en el almacén de JCB que aún no tienen consolidado ni envío propio.</p>
              <BarraFiltros f={fd} placeholder="Buscar orden, comprador, fabricante o producto" />
              <Tabla columnas={columnasDisp} filas={fd.filtrados} cargando={lista.cargando}
                vacio={fd.activos ? 'Ninguna orden coincide con los filtros.' : 'No hay órdenes por consolidar.'} />
            </Tarjeta>
          )}
        </div>
      )}
      {modal?.tipo === 'crear' && <ModalCrear datos={d} alCerrar={() => setModal(null)} alCrear={ex.crear} />}
      {detalle && <ModalConsolidado c={detalle} datos={d} ex={ex} alCerrar={() => setModal(null)} />}
    </div>
  )
}

/** Crear consolidado: vía, destino y órdenes recibidas en JCB con ese destino (P-55). */
function ModalCrear({ datos, alCerrar, alCrear }) {
  const destinos = useMemo(() => [...new Map(datos.disponibles.map((o) => [normalizar(o.ciudad), o.ciudad])).values()], [datos])
  const [v, setV] = useState({ via: datos.vias[0], destino: destinos[0] ?? '', bultos: '', peso_kg: '', volumen_m3: '', transportista: '', guia: '', observaciones: '' })
  const [elegidas, setElegidas] = useState([])
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  const candidatas = datos.disponibles.filter((o) => normalizar(o.ciudad) === normalizar(v.destino) && (!o.via || o.via === v.via))
  useEffect(() => { setElegidas(candidatas.map((o) => o.id)) }, [v.destino, v.via]) // eslint-disable-line react-hooks/exhaustive-deps
  const cambiar = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }))
  const sugerido = candidatas.filter((o) => elegidas.includes(o.id)).reduce((t, o) => ({ bultos: t.bultos + (o.bultos ?? 0), peso: t.peso + Number(o.peso_kg ?? 0) }), { bultos: 0, peso: 0 })

  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await alCrear({ ...Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === '' ? null : x])), ordenes: elegidas })
    setEnviando(false)
    setErrores(r.errores)
    if (r.ok) alCerrar()
  }

  return (
    <Modal abierto ancho="max-w-3xl" titulo="Crear consolidado" alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-consolidado" cargando={enviando} disabled={!elegidas.length}>Crear consolidado ({elegidas.length})</Boton></>}>
      <form id="form-consolidado" onSubmit={enviar} className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo etiqueta="Vía" error={errores.via}>
            <select className={SELECT} value={v.via} onChange={cambiar('via')}>{datos.vias.map((x) => <option key={x}>{x}</option>)}</select>
          </Campo>
          <Campo etiqueta="Destino" error={errores.destino} ayuda="Un consolidado lleva órdenes de un solo destino.">
            <select className={SELECT} value={v.destino} onChange={cambiar('destino')}>{destinos.map((x) => <option key={x}>{x}</option>)}</select>
          </Campo>
        </div>
        <fieldset>
          <legend className="mb-1 text-sm font-medium">Órdenes listas para consolidar</legend>
          {candidatas.length ? (
            <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto">
              {candidatas.map((o) => (
                <li key={o.id}>
                  <label className="flex items-start gap-2 rounded-control border border-borde px-3 py-2 text-sm">
                    <input type="checkbox" className="mt-1" checked={elegidas.includes(o.id)}
                      onChange={(e) => setElegidas((x) => (e.target.checked ? [...x, o.id] : x.filter((id) => id !== o.id)))} />
                    <span><b>{o.codigo}</b> · {o.producto}<span className="block text-xs text-texto-suave">{o.fabricante} → {o.comprador} · {o.cantidad.toLocaleString('es-PE')} u.{o.bultos ? ` · ${o.bultos} bultos` : ''}</span></span>
                  </label>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-texto-suave">No hay órdenes por consolidar para {v.destino} por vía {v.via}.</p>}
          {errores.ordenes && <p className="mt-1 text-xs text-peligro" role="alert">{errores.ordenes}</p>}
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-3">
          <Campo etiqueta="Bultos" type="number" min="1" value={v.bultos} onChange={cambiar('bultos')} error={errores.bultos}
            ayuda={sugerido.bultos ? `Fichas de embalaje: ${sugerido.bultos}` : undefined} />
          <Campo etiqueta="Peso (kg)" type="number" min="0.01" step="0.01" value={v.peso_kg} onChange={cambiar('peso_kg')} error={errores.peso_kg}
            ayuda={sugerido.peso ? `Fichas de embalaje: ${sugerido.peso.toLocaleString('es-PE')} kg` : undefined} />
          <Campo etiqueta="Volumen (m³)" type="number" min="0.01" step="0.01" value={v.volumen_m3} onChange={cambiar('volumen_m3')} error={errores.volumen_m3} />
          <Campo etiqueta="Transportista" maxLength={160} value={v.transportista} onChange={cambiar('transportista')} error={errores.transportista} />
          <Campo etiqueta="N.º de guía" maxLength={80} value={v.guia} onChange={cambiar('guia')} error={errores.guia}
            ayuda="Guía aérea, conocimiento de embarque o guía terrestre." />
        </div>
        <p className="text-xs text-texto-suave">Bultos, peso, transportista y guía se pueden completar después; son obligatorios para registrar la salida.</p>
      </form>
    </Modal>
  )
}

/** Detalle del consolidado: datos y órdenes, documentos y tracking. */
function ModalConsolidado({ c, datos, ex, alCerrar }) {
  const [pestana, setPestana] = useState('datos')
  const [eliminar, setEliminar] = useState(false)
  const cargados = c.documentos.filter((x) => x.cargado).length
  return (
    <Modal abierto ancho="max-w-4xl" titulo={`Consolidado ${c.codigo} · ${c.via} a ${c.destino}`} alCerrar={alCerrar}
      pie={<>{datos.puede_editar && c.estado === CONSOLIDADO.EN_PREPARACION && <Boton variante="peligro" icono={Trash2} onClick={() => setEliminar(true)}>Eliminar</Boton>}
        <Boton variante="secundario" onClick={alCerrar}>Cerrar</Boton></>}>
      <div className="mb-3 flex items-center gap-2 text-sm"><Insignia>{c.estado}</Insignia><span className="text-texto-suave">Tramo actual: <b className="text-texto">{c.tramo}</b></span></div>
      <Pestanas activa={pestana} alCambiar={setPestana} opciones={[
        { clave: 'datos', etiqueta: `Órdenes y carga (${c.ordenes.length})` },
        { clave: 'documentos', etiqueta: `Documentos (${cargados}/${c.documentos.length})` },
        { clave: 'tracking', etiqueta: 'Tracking' },
      ]} />
      {pestana === 'datos' && <DatosConsolidado c={c} datos={datos} ex={ex} />}
      {pestana === 'documentos' && <DocumentosConsolidado c={c} puedeEditar={datos.puede_editar} ex={ex} />}
      {pestana === 'tracking' && <TrackingConsolidado c={c} puedeEditar={datos.puede_editar} ex={ex} />}
      <ConfirmarAccion abierto={eliminar} titulo={`Eliminar el consolidado ${c.codigo}`} mensaje="Sus órdenes quedan libres para consolidar de nuevo."
        textoConfirmar="Eliminar" peligro alCerrar={() => setEliminar(false)}
        alConfirmar={async () => { const r = await ex.eliminar(c.id); setEliminar(false); if (r.ok) alCerrar() }} />
    </Modal>
  )
}

function DatosConsolidado({ c, datos, ex }) {
  const editable = datos.puede_editar
  const enPreparacion = c.estado === CONSOLIDADO.EN_PREPARACION
  const [v, setV] = useState({})
  const [agregar, setAgregar] = useState('')
  const [errores, setErrores] = useState({})
  const [guardando, setGuardando] = useState(false)
  useEffect(() => {
    setV({ bultos: c.bultos ?? '', peso_kg: c.peso_kg ?? '', volumen_m3: c.volumen_m3 ?? '', transportista: c.transportista ?? '', guia: c.guia ?? '', observaciones: c.observaciones ?? '' })
    setErrores({})
  }, [c])
  const cambiar = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }))
  const candidatas = datos.disponibles.filter((o) => normalizar(o.ciudad) === normalizar(c.destino) && (!o.via || o.via === c.via))
  const accion = async (cuerpo) => {
    setGuardando(true)
    const r = await ex.guardar(c.id, cuerpo)
    setGuardando(false)
    setErrores(r.errores)
    return r
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="divide-y divide-borde rounded-control border border-borde">
        {c.ordenes.map((o) => (
          <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
            <span><b>{o.codigo}</b> · {o.producto}<span className="block text-xs text-texto-suave">{o.fabricante} → {o.comprador} · {o.cantidad.toLocaleString('es-PE')} u. · {o.etapa}</span></span>
            {editable && enPreparacion && c.ordenes.length > 1 && (
              <Boton tamano="sm" variante="fantasma" onClick={() => accion({ ordenes: c.ordenes.filter((x) => x.id !== o.id).map((x) => x.id) })}>Quitar</Boton>
            )}
          </li>
        ))}
      </ul>
      {editable && enPreparacion && candidatas.length > 0 && (
        <div className="flex flex-wrap items-end gap-2">
          <Campo className="min-w-64 flex-1" etiqueta="Agregar orden">
            <select className={SELECT} value={agregar} onChange={(e) => setAgregar(e.target.value)}>
              <option value="">Selecciona…</option>
              {candidatas.map((o) => <option key={o.id} value={o.id}>{o.codigo} · {o.comprador} · {o.producto}</option>)}
            </select>
          </Campo>
          <Boton variante="secundario" icono={Plus} disabled={!agregar} cargando={guardando}
            onClick={async () => { const r = await accion({ ordenes: [...c.ordenes.map((x) => x.id), Number(agregar)] }); if (r.ok) setAgregar('') }}>Agregar</Boton>
        </div>
      )}
      {errores.ordenes && <p className="text-xs text-peligro" role="alert">{errores.ordenes}</p>}
      <form className="grid gap-3 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); accion(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === '' ? null : x]))) }}>
        <Campo etiqueta="Bultos" type="number" min="1" value={v.bultos ?? ''} onChange={cambiar('bultos')} error={errores.bultos} disabled={!editable} />
        <Campo etiqueta="Peso (kg)" type="number" min="0.01" step="0.01" value={v.peso_kg ?? ''} onChange={cambiar('peso_kg')} error={errores.peso_kg} disabled={!editable} />
        <Campo etiqueta="Volumen (m³)" type="number" min="0.01" step="0.01" value={v.volumen_m3 ?? ''} onChange={cambiar('volumen_m3')} error={errores.volumen_m3} disabled={!editable} />
        <Campo etiqueta="Transportista" maxLength={160} value={v.transportista ?? ''} onChange={cambiar('transportista')} error={errores.transportista} disabled={!editable} />
        <Campo etiqueta="N.º de guía" maxLength={80} value={v.guia ?? ''} onChange={cambiar('guia')} error={errores.guia} disabled={!editable} />
        <Campo etiqueta="Observaciones" maxLength={1000} value={v.observaciones ?? ''} onChange={cambiar('observaciones')} error={errores.observaciones} disabled={!editable} />
        {editable && <div className="sm:col-span-3"><Boton type="submit" cargando={guardando}>Guardar cambios</Boton></div>}
      </form>
    </div>
  )
}

/** Documentos de exportación (P-56): el packing list se genera; los demás se suben como archivos privados. */
function DocumentosConsolidado({ c, puedeEditar, ex }) {
  const [subir, setSubir] = useState(null)
  return (
    <>
      <p className="mb-3 text-xs text-texto-suave">Documentos internos de JCB: el consolidado puede llevar órdenes de varios compradores. El packing list consolidado se genera con las fichas de embalaje.</p>
      <ul className="divide-y divide-borde rounded-control border border-borde">
        {c.documentos.map((x) => (
          <li key={x.tipo} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
            <span className="flex items-center gap-2"><FileText size={16} aria-hidden />
              <span>{x.titulo}<span className="block text-xs text-texto-suave">
                {x.generado ? 'Lo genera CONECTA' : x.cargado ? [x.numero && `N.º ${x.numero}`, x.fecha && fecha(x.fecha), x.subido_por && `subió ${x.subido_por}`].filter(Boolean).join(' · ') : 'Falta subirlo'}
              </span></span>
            </span>
            <span className="flex items-center gap-2">
              <Insignia>{x.cargado ? 'Cargado' : 'Pendiente'}</Insignia>
              {x.cargado && <Boton tamano="sm" variante="secundario" onClick={() => ex.verDocumento(c.id, x.tipo, `${x.titulo} ${c.codigo}`)}>{x.generado ? 'Ver PDF' : 'Ver'}</Boton>}
              {!x.generado && puedeEditar && <Boton tamano="sm" variante="secundario" icono={Upload} onClick={() => setSubir(x)}>{x.cargado ? 'Reemplazar' : 'Subir'}</Boton>}
            </span>
          </li>
        ))}
      </ul>
      {subir && <ModalSubir doc={subir} alCerrar={() => setSubir(null)} alSubir={(v) => ex.subirDocumento(c.id, subir.tipo, v)} />}
    </>
  )
}

function ModalSubir({ doc, alCerrar, alSubir }) {
  const [v, setV] = useState({ archivo: null, numero: doc.numero ?? '', fecha: doc.fecha ?? '' })
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await alSubir({ archivo: v.archivo, numero: v.numero || null, fecha: v.fecha || null })
    setEnviando(false)
    setErrores(r.errores)
    if (r.ok) alCerrar()
  }
  return (
    <Modal abierto titulo={doc.titulo} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-documento" cargando={enviando} disabled={!v.archivo}>Subir</Boton></>}>
      <form id="form-documento" onSubmit={enviar} className="flex flex-col gap-3">
        <Campo etiqueta="Archivo (PDF, JPG o PNG)" type="file" accept="application/pdf,image/jpeg,image/png" required
          onChange={(e) => setV((x) => ({ ...x, archivo: e.target.files?.[0] ?? null }))} error={errores.archivo} ayuda="Hasta 20 MB. Reemplaza al anterior, si lo hay." />
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo etiqueta="Número (opcional)" maxLength={80} value={v.numero} onChange={(e) => setV((x) => ({ ...x, numero: e.target.value }))} error={errores.numero} />
          <Campo etiqueta="Fecha (opcional)" type="date" value={v.fecha} onChange={(e) => setV((x) => ({ ...x, fecha: e.target.value }))} error={errores.fecha} />
        </div>
      </form>
    </Modal>
  )
}

/** Tracking manual por tramos (P-56): solo avanza. La salida y la entrega se aplican a todas las órdenes del consolidado. */
function TrackingConsolidado({ c, puedeEditar, ex }) {
  const siguientes = c.tramos.map((nombre, i) => ({ nombre, i })).filter((t) => t.i > c.tramo_actual)
  const [v, setV] = useState({ tramo: '', fecha: hoy(), nota: '' })
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  useEffect(() => { setV({ tramo: siguientes[0]?.i ?? '', fecha: hoy(), nota: '' }); setErrores({}) }, [c.tramo_actual]) // eslint-disable-line react-hooks/exhaustive-deps
  const historial = Object.fromEntries(c.historial.map((h) => [h.indice, h]))
  const tramos = c.tramos.map((nombre, i) => ({ nombre, fecha: historial[i]?.fecha, nota: historial[i]?.nota }))
  const elegido = Number(v.tramo)
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await ex.avanzar(c.id, { tramo: elegido, fecha: v.fecha, nota: v.nota || null })
    setEnviando(false)
    setErrores(r.errores)
  }
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <LineaTramos tramos={tramos} actual={c.tramo_actual} />
      {puedeEditar && siguientes.length > 0 && (
        <form onSubmit={enviar} className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">Actualizar tracking</h3>
          <Campo etiqueta="Nuevo tramo" error={errores.tramo}>
            <select className={SELECT} value={v.tramo} onChange={(e) => setV((x) => ({ ...x, tramo: e.target.value }))}>
              {siguientes.map((t) => <option key={t.i} value={t.i}>{t.nombre}</option>)}
            </select>
          </Campo>
          <Campo etiqueta="Fecha" type="date" max={hoy()} required value={v.fecha} onChange={(e) => setV((x) => ({ ...x, fecha: e.target.value }))} error={errores.fecha} />
          <Campo etiqueta="Nota (opcional)" maxLength={300} placeholder="Ej.: vuelo CM-201" value={v.nota} onChange={(e) => setV((x) => ({ ...x, nota: e.target.value }))} error={errores.nota} />
          {c.tramo_actual === 0 && (
            <p className="rounded-control bg-aviso-fondo p-2 text-xs text-aviso">Es la salida: se completa la ficha de envío de cada orden y se despacha todo su saldo del almacén. Exige bultos, peso, transportista y guía.</p>
          )}
          {elegido === c.tramos.length - 1 && (
            <p className="rounded-control bg-aviso-fondo p-2 text-xs text-aviso">Cada orden pasa a «Entregado al comprador» con esta fecha.</p>
          )}
          <Boton type="submit" cargando={enviando}>Actualizar tracking</Boton>
        </form>
      )}
    </div>
  )
}
