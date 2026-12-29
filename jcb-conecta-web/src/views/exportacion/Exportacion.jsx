import { ArrowRight, Check, CheckCircle2, Clock, FileText, PackageOpen, Plane, Plus, Ship, Trash2, Truck, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Campo from '../../components/common/Campo'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import { Esqueleto } from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Pestanas from '../../components/common/Pestanas'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { useExportacion } from '../../hooks/useLogistica'
import { fecha, monto } from '../../utils/formato'
import { CONSOLIDADO } from '../../utils/estados'
import { celebrar } from '../../utils/celebrar'
import CifraViva from '../../components/vida/CifraViva'
import { NombreOrden } from '../../components/vida/Enlaces'
import ImagenProducto from '../../components/vida/ImagenProducto'
import Opciones from '../../components/vida/Opciones'
import Recorrido from '../../components/vida/Recorrido'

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
  const [modal, setModal] = useState(null) // { tipo: 'detalle', id, ver }
  const f = useFiltrosLista(d?.consolidados, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const fd = useFiltrosLista(d?.disponibles, { filtros: FILTROS_DISP, texto: TEXTO_DISP })
  const tarjeta = (clave) => ({ valor: d ? f.conteos[clave] : '—', activa: pestana === 'consolidados' && f.tarjeta === clave,
    alSeleccionar: () => { setPestana('consolidados'); f.elegirTarjeta(clave) } })
  const detalle = modal?.tipo === 'detalle' ? d?.consolidados.find((c) => c.id === modal.id) : null

  return (
    <div>
      <EncabezadoPagina titulo="Consolidación y exportación"
        descripcion="Reúne la mercadería de varios fabricantes en una sola expedición a Venezuela, con sus documentos de exportación y el tracking por tramos. Cada comprador sigue solo sus órdenes."
        acciones={<><BotonActualizar alActualizar={lista.recargar} cargando={lista.cargando} />
          {d?.puede_editar && <Boton icono={Plus} disabled={!d.disponibles.length} onClick={() => setPestana('disponibles')}>Armar un envío</Boton>}</>} />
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
            { clave: 'disponibles', etiqueta: `Armar un envío (${d?.disponibles.length ?? 0})` },
          ]} />
          {pestana === 'consolidados' ? (
            <Tarjeta titulo="Consolidados">
              <BarraFiltros f={f} placeholder="Buscar consolidado, orden, comprador o guía" />
              {!d ? <Esqueleto /> : !f.filtrados.length ? <EstadoVacio mensaje={f.activos ? 'Ningún consolidado coincide con los filtros.' : 'Aún no hay consolidados. Crea el primero con las órdenes recibidas en JCB.'} /> : (
                <ul className="flex flex-col gap-3">
                  {f.filtrados.map((c, i) => <li key={c.id} className="entra" style={{ '--i': i }}><TarjetaViaje c={c} alVer={(ver) => setModal({ tipo: 'detalle', id: c.id, ver })} puedeEditar={d.puede_editar} /></li>)}
                </ul>
              )}
            </Tarjeta>
          ) : (
            <Tarjeta titulo="Armar un envío">
              <p className="mb-3 text-sm text-texto-suave">Toca los pedidos que viajan juntos. Un consolidado lleva un solo destino y una sola vía.</p>
              <BarraFiltros f={fd} placeholder="Buscar orden, comprador, fabricante o producto" />
              {!d ? <Esqueleto /> : !fd.filtrados.length ? <EstadoVacio mensaje={fd.activos ? 'Ninguna orden coincide con los filtros.' : 'No hay pedidos en el almacén por enviar.'} detalle={fd.activos ? undefined : 'Aparecen aquí al recibirlos.'} />
                : <ArmarEnvio datos={d} visibles={fd.filtrados} alCrear={ex.crear} alCreado={() => setPestana('consolidados')} />}
            </Tarjeta>
          )}
        </div>
      )}
      {detalle && <ModalConsolidado key={detalle.id} inicial={modal.ver} c={detalle} datos={d} ex={ex} alCerrar={() => setModal(null)} />}
    </div>
  )
}

const VIAS = { Aérea: Plane, Marítima: Ship, Terrestre: Truck }

/** Un consolidado en camino: por dónde va, sus pedidos y a dónde avanza. */
function TarjetaViaje({ c, alVer, puedeEditar }) {
  const Icono = VIAS[c.via] ?? Ship
  const faltan = c.documentos.filter((x) => !x.cargado).length
  const siguiente = c.tramos[c.tramo_actual + 1]
  return (
    <article className="flex flex-col gap-4 rounded-tarjeta border border-borde bg-superficie p-4 sm:p-5">
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primario text-acento-primario"><Icono className="size-5" aria-hidden /></span>
        <div className="min-w-0 flex-1 basis-48 text-sm">
          <b className="text-lg">{c.codigo} a {c.destino}</b>
          <div className="text-texto-suave">{c.ordenes.map((o, i) => <span key={o.id}>{i > 0 && ', '}<NombreOrden id={o.id}>{o.codigo}</NombreOrden> {o.producto}</span>)}</div>
          <div className="text-texto-suave">{numero(c.bultos)} bultos · {numero(c.peso_kg)} kg · {numero(c.volumen_m3)} m³</div>
        </div>
        <Insignia>{c.estado}</Insignia>
      </div>
      <div>
        <div className="mb-1 flex flex-wrap justify-between gap-2 text-sm"><b>{c.tramo}</b><span className="text-texto-suave">{c.tramo_actual + 1} de {c.tramos.length}</span></div>
        <div className="flex gap-1" aria-hidden>{c.tramos.map((t, i) => <span key={t} className={`h-1.5 flex-1 rounded-full ${i <= c.tramo_actual ? 'bg-acento' : 'bg-borde'}`} />)}</div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className={faltan && siguiente ? 'text-aviso' : 'text-texto-suave'}>{faltan ? `Faltan ${faltan} de ${c.documentos.length} documentos` : 'Documentos completos'}</span>
        <span className="flex flex-wrap gap-2"><Boton tamano="sm" variante="secundario" onClick={() => alVer('datos')}>Ver detalle</Boton>
          {siguiente && puedeEditar && <Boton tamano="sm" variante="acento" icono={ArrowRight} onClick={() => alVer('tracking')}>Avanzar el viaje</Boton>}</span>
      </div>
    </article>
  )
}

/** Armar un envío (P-55): los pedidos se tocan para sumarlos y los totales cambian al instante. */
function ArmarEnvio({ datos, visibles, alCrear, alCreado }) {
  const [elegidas, setElegidas] = useState([])
  const [via, setVia] = useState(null)
  const [v, setV] = useState({ bultos: '', peso_kg: '', volumen_m3: '', transportista: '', guia: '' })
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  const suyas = datos.disponibles.filter((o) => elegidas.includes(o.id))
  const destino = suyas[0]?.ciudad
  // La ficha de envío de una orden puede fijar la vía.
  const fijada = suyas.find((o) => o.via)?.via
  const actual = fijada ?? via ?? datos.vias[0]
  const motivo = (o) => (destino && normalizar(o.ciudad) !== normalizar(destino) ? `Va a ${o.ciudad}, no a ${destino}` : o.via && suyas.length && o.via !== actual ? `Su ficha dice vía ${o.via}` : null)
  const bultos = suyas.reduce((t, o) => t + (o.bultos ?? o.recibido?.bultos ?? 0), 0)
  const kilos = Math.round(suyas.reduce((t, o) => t + Number(o.peso_kg ?? o.recibido?.peso_kg ?? 0), 0) * 10) / 10
  const cambiar = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }))
  const crear = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await alCrear({ via: actual, destino, bultos: v.bultos || bultos || null, peso_kg: v.peso_kg || kilos || null, volumen_m3: v.volumen_m3 || null, transportista: v.transportista || null, guia: v.guia || null, ordenes: elegidas })
    setEnviando(false)
    setErrores(r.errores)
    if (r.ok) alCreado()
  }
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <ul className="flex flex-col gap-2">
        {visibles.map((o) => {
          const dentro = elegidas.includes(o.id)
          const no = dentro ? null : motivo(o)
          return (
            <li key={o.id}>
              <button type="button" aria-pressed={dentro} disabled={!datos.puede_editar || Boolean(no)} onClick={() => setElegidas((x) => (dentro ? x.filter((id) => id !== o.id) : [...x, o.id]))}
                className={`flex w-full items-center gap-3 rounded-tarjeta border p-3 text-left text-sm transition enabled:hover:border-acento disabled:cursor-not-allowed disabled:opacity-60 ${dentro ? 'border-acento bg-acento/10 ring-1 ring-acento' : 'border-borde'}`}>
                <span className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${dentro ? 'border-acento bg-acento text-acento-texto' : 'border-borde'}`} aria-hidden>{dentro && <Check className="size-4" />}</span>
                <ImagenProducto src={o.imagen} nombre={o.producto} className="size-14 shrink-0 rounded-control" />
                <span className="min-w-0 flex-1">
                  <b className="block truncate">{o.codigo} · {o.producto}</b>
                  <span className="block text-texto-suave">{o.cantidad.toLocaleString('es-PE')} u. · {o.bultos ?? o.recibido?.bultos ?? '—'} bultos · {o.ciudad} · {o.comprador}</span>
                  {no && <span className="block text-xs">{no}</span>}
                  {o.falta > 0 && <span className="block text-xs text-aviso">Saldo pendiente: {monto(o.falta)}. No sale de Lima hasta pagarlo.</span>}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <form onSubmit={crear} className="flex flex-col gap-4">
        <Opciones centrado columnas="grid-cols-3 sm:grid-cols-3" leyenda="Vía" valor={actual} alElegir={setVia} opciones={datos.vias.map((x) => ({ valor: x, icono: VIAS[x] ?? Ship, motivo: fijada && fijada !== x ? 'Fijada en la ficha' : undefined }))} />
        <dl className="grid grid-cols-3 rounded-tarjeta bg-primario p-4 text-center text-primario-texto">
          {[['Pedidos', suyas.length], ['Bultos', bultos], ['Kilos aprox.', kilos]].map(([k, x]) => <div key={k} className="flex flex-col-reverse"><dt className="text-xs text-lateral-texto">{k}</dt><dd className="cifra text-2xl font-semibold"><CifraViva valor={x} /></dd></div>)}
        </dl>
        <p className="text-xs text-texto-suave">Bultos y kilos salen de la ficha de embalaje o de la recepción. Corrígelos al pesar; para la salida hacen falta también transportista y guía.</p>
        <details className="rounded-tarjeta border border-borde p-3 text-sm">
          <summary className="font-medium">Datos de la carga (se pueden completar después)</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Campo etiqueta="Bultos" type="number" min="1" placeholder={bultos ? String(bultos) : undefined} value={v.bultos} onChange={cambiar('bultos')} error={errores.bultos} />
            <Campo etiqueta="Peso (kg)" type="number" min="0.01" step="0.01" placeholder={kilos ? String(kilos) : undefined} value={v.peso_kg} onChange={cambiar('peso_kg')} error={errores.peso_kg} />
            <Campo etiqueta="Volumen (m³)" type="number" min="0.01" step="0.01" value={v.volumen_m3} onChange={cambiar('volumen_m3')} error={errores.volumen_m3} />
            <Campo etiqueta="Transportista" maxLength={160} value={v.transportista} onChange={cambiar('transportista')} error={errores.transportista} />
            <Campo etiqueta="N.º de guía" maxLength={80} value={v.guia} onChange={cambiar('guia')} error={errores.guia} />
          </div>
        </details>
        {(errores.ordenes ?? errores.destino ?? errores.via) && <p className="text-xs text-peligro" role="alert">{errores.ordenes ?? errores.destino ?? errores.via}</p>}
        {datos.puede_editar && <Boton type="submit" icono={ArrowRight} cargando={enviando} disabled={!suyas.length}>{destino ? `Crear consolidado a ${destino}` : 'Crear consolidado'}</Boton>}
      </form>
    </div>
  )
}

/** Detalle del consolidado: datos y órdenes, documentos y tracking. */
function ModalConsolidado({ c, datos, ex, inicial = 'datos', alCerrar }) {
  const [pestana, setPestana] = useState(inicial)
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
        { clave: 'tracking', etiqueta: 'El viaje' },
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
  const faltan = c.documentos.filter((x) => !x.cargado).length
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await ex.avanzar(c.id, { tramo: elegido, fecha: v.fecha, nota: v.nota || null })
    setEnviando(false)
    if (r.ok && elegido === c.tramos.length - 1) celebrar()
    setErrores(r.errores)
  }
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Recorrido vertical etiqueta="Tramos del envío" pasos={tramos} hechos={c.tramo_actual + 1} />
      {puedeEditar && siguientes.length > 0 && (
        <form onSubmit={enviar} className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">Avanzar el viaje</h3>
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
          {faltan > 0 && <p className="rounded-control bg-aviso-fondo p-2 text-xs text-aviso">Faltan {faltan} documentos. Cárgalos antes de llegar a la aduana.</p>}
          <Boton type="submit" variante="acento" icono={ArrowRight} cargando={enviando}>Avanzar: {c.tramos[elegido]}</Boton>
        </form>
      )}
    </div>
  )
}
