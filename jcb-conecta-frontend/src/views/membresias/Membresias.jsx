import { CalendarClock, CheckCircle2, Clock, Link2, Paperclip, Pencil, Plus, Tag, Trash2, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Campo from '../../components/common/Campo'
import Cargando from '../../components/common/Cargando'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Par from '../../components/common/Par'
import Pestanas from '../../components/common/Pestanas'
import Tabla from '../../components/common/Tabla'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import ModalEnlacePago from '../../components/membresias/ModalEnlacePago'
import ModalEditarPlan from '../../components/membresias/ModalEditarPlan'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import useMembresias, { useEnlacesPago } from '../../hooks/useMembresias'
import useRutas from '../../hooks/useRutas'
import { COBRO } from '../../utils/estados'
import { erroresCampos, mensajeError } from '../../utils/errores'
import { duracion, fecha, fechaHora, hoy, monto, montoCobro, precioPlan } from '../../utils/formato'

const PESTANAS = [
  { clave: 'cobros', etiqueta: 'Cobros' },
  { clave: 'planes', etiqueta: 'Planes' },
  { clave: 'cupones', etiqueta: 'Cupones' },
  { clave: 'cambio', etiqueta: 'Tipo de cambio' },
]

/* ---------- Cobros (D-6, D-10) ---------- */

const FILTROS_COBROS = [
  { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (c) => c.estado, opciones: Object.values(COBRO).map((e) => ({ value: e, label: e })) },
  { clave: 'tipo', etiqueta: 'Tipo', todos: 'Compradores y fabricantes', valor: (c) => c.tipo },
  { clave: 'plan', etiqueta: 'Plan pagado', todos: 'Todos los planes', valor: (c) => c.plan },
  { clave: 'moneda', etiqueta: 'Moneda', todos: 'Dólares y soles', valor: (c) => (c.moneda === 'PEN' ? 'Soles' : 'Dólares') },
]
const TARJETAS_COBROS = [
  { clave: 'pendientes', prueba: (c) => c.estado === COBRO.PENDIENTE },
  { clave: 'aprobados', prueba: (c) => c.estado === COBRO.APROBADO },
  { clave: 'cupon', prueba: (c) => Boolean(c.cupon) && c.estado !== COBRO.ANULADO },
  { clave: 'rechazados', prueba: (c) => c.estado === COBRO.RECHAZADO },
]
const TEXTO_COBROS = (c) => [c.codigo, c.empresa, c.plan, c.referencia, c.cupon]

function Cobros({ m }) {
  const [resolviendo, setResolviendo] = useState(null)
  const [nota, setNota] = useState('')
  const f = useFiltrosLista(m.cobros.datos?.cobros, { filtros: FILTROS_COBROS, tarjetas: TARJETAS_COBROS, texto: TEXTO_COBROS })
  const tarjeta = (clave) => ({ valor: m.cobros.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  const columnas = [
    { clave: 'empresa', titulo: 'Empresa', render: (c) => <><div className="font-medium">{c.empresa}</div><div className="text-xs text-texto-suave">{c.codigo} · {c.tipo} · {fechaHora(c.fecha)}</div></> },
    { clave: 'plan', titulo: 'Plan', render: (c) => <><Par desde={c.plan_actual} hasta={c.plan} tipo="hacia" /><div className="text-xs text-texto-suave">{c.meses === 1 ? '1 mes' : `${c.meses} meses`}{c.vigente_hasta && ` · hasta el ${fecha(c.vigente_hasta)}`}</div></> },
    { clave: 'monto', titulo: 'Monto', render: (c) => <>{montoCobro(c)}{c.cupon && <div className="text-xs text-exito">Cupón {c.cupon}: − {monto(c.descuento)}</div>}<div className="text-xs text-texto-suave">Ref. {c.referencia ?? '—'}{c.fecha_pago && ` · ${fecha(c.fecha_pago)}`}</div></> },
    { clave: 'estado', titulo: 'Estado', render: (c) => <><Insignia>{c.estado}</Insignia>{c.nota && <div className="text-xs text-texto-suave">{c.nota}</div>}{c.resuelto_por && <div className="text-xs text-texto-suave">{c.resuelto_por}</div>}</> },
    {
      clave: 'acciones', titulo: '', className: 'text-right', render: (c) => (
        <div className="flex justify-end gap-2">
          {c.comprobante && <Boton tamano="sm" variante="fantasma" icono={Paperclip} onClick={() => m.verVoucher(c)}>Voucher</Boton>}
          {c.estado === COBRO.PENDIENTE && <>
            <Boton variante="secundario" tamano="sm" onClick={() => { setNota(''); setResolviendo({ c, tipo: 'rechazar' }) }}>Rechazar</Boton>
            <Boton tamano="sm" onClick={() => setResolviendo({ c, tipo: 'aprobar' })}>Aprobar</Boton>
          </>}
        </div>
      ),
    },
  ]

  const confirmar = async () => {
    const ok = resolviendo.tipo === 'aprobar' ? await m.aprobar(resolviendo.c.id) : await m.rechazar(resolviendo.c.id, nota)
    if (ok) setResolviendo(null)
  }

  if (m.cobros.error) return <MensajeError mensaje={m.cobros.error} alReintentar={m.cobros.recargar} />
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <TarjetaIndicador etiqueta="Por verificar" icono={Clock} detalle="Revisa el voucher" {...tarjeta('pendientes')} />
        <TarjetaIndicador etiqueta="Aprobados" icono={CheckCircle2} detalle="Plan aplicado" {...tarjeta('aprobados')} />
        <TarjetaIndicador etiqueta="Con cupón" icono={Tag} detalle="Descuento aplicado" {...tarjeta('cupon')} />
        <TarjetaIndicador etiqueta="Rechazados" icono={XCircle} detalle="Con el motivo" {...tarjeta('rechazados')} />
        <TarjetaIndicador etiqueta="Vencen en 7 días" icono={CalendarClock} valor={m.cobros.datos?.por_vencer ?? '—'}
          detalle={`De ${m.cobros.datos?.vigentes ?? '—'} planes pagados con fecha`} />
      </div>
      <BarraFiltros f={f} placeholder="Buscar cobro, empresa, plan, referencia o cupón" />
      <Tabla columnas={columnas} filas={f.filtrados} cargando={m.cobros.cargando}
        vacio={f.activos ? 'Ningún cobro coincide con los filtros.' : 'Todavía no hay cobros de membresía.'} />
      <Modal abierto={Boolean(resolviendo)} titulo={resolviendo?.tipo === 'aprobar' ? 'Aprobar cobro' : 'Rechazar cobro'} alCerrar={() => setResolviendo(null)}
        pie={<><Boton variante="secundario" onClick={() => setResolviendo(null)}>Cancelar</Boton>
          <Boton variante={resolviendo?.tipo === 'aprobar' ? 'primario' : 'peligro'} onClick={confirmar} disabled={resolviendo?.tipo === 'rechazar' && !nota.trim()}>
            {resolviendo?.tipo === 'aprobar' ? 'Aprobar y aplicar el plan' : 'Rechazar'}</Boton></>}>
        {resolviendo && <div className="flex flex-col gap-3 text-sm">
          <p><b>{resolviendo.c.empresa}</b> · {resolviendo.c.codigo}: plan {resolviendo.c.plan} por {resolviendo.c.meses === 1 ? '1 mes' : `${resolviendo.c.meses} meses`}, {montoCobro(resolviendo.c)}, referencia {resolviendo.c.referencia}.</p>
          {resolviendo.tipo === 'aprobar'
            ? <p className="text-texto-suave">Confirma que el dinero llegó a la cuenta de JCB. El plan se aplica hoy (o se suma al vencimiento, si es una renovación).</p>
            : <Campo etiqueta="Motivo" required maxLength={255} value={nota} onChange={(e) => setNota(e.target.value)} ayuda="La empresa lo verá en su historial de pagos." />}
        </div>}
      </Modal>
    </>
  )
}

/* ---------- Planes ---------- */

function ListaPlanes({ titulo, planes, detalle, alEditar }) {
  return (
    <Tarjeta titulo={titulo}>
      <ul className="divide-y divide-borde">
        {planes.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-3 py-2">
            <div><div className="font-medium">{p.nombre}</div><div className="text-xs text-texto-suave">{detalle(p)}</div></div>
            <div className="flex items-center gap-2"><b className="text-sm">{precioPlan(p)}</b>
              <button type="button" onClick={() => alEditar(p)} className="rounded-control p-1.5 text-texto-suave hover:bg-superficie-alt" aria-label={`Editar plan ${p.nombre}`}><Pencil className="size-4" /></button></div>
          </li>
        ))}
      </ul>
    </Tarjeta>
  )
}

function Planes({ m }) {
  const tieneRuta = useRutas()
  const [editando, setEditando] = useState(null)
  if (m.planes.error) return <MensajeError mensaje={m.planes.error} alReintentar={m.planes.recargar} />
  if (!m.planes.datos) return <Cargando />
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <ListaPlanes titulo="Planes de comprador" planes={m.planes.datos.comprador} alEditar={setEditando}
          detalle={(p) => `${p.descripcion} · recomendaciones ${String(p.recomendaciones ?? '').toLowerCase()}`} />
        <ListaPlanes titulo="Planes de fabricante" planes={m.planes.datos.fabricante} alEditar={setEditando}
          detalle={(p) => `${p.limite_productos ?? 'Sin límite de'} productos · video hasta ${duracion(p.video_max_segundos)} · nivel de recomendación ${p.nivel_recomendacion}/3`} />
      </div>
      <p className="mt-4 text-sm text-texto-suave">Los precios se muestran sin impuesto. El plan gratis es al que vuelve una empresa cuando vence su plan pagado.
        {(tieneRuta('/fabricantes') || tieneRuta('/compradores')) && <> Para asignar un plan sin cobro (no vence), usa {[tieneRuta('/fabricantes') && <Link key="f" className="text-primario hover:underline" to="/fabricantes">Fabricantes</Link>,
          tieneRuta('/compradores') && <Link key="c" className="text-primario hover:underline" to="/compradores">Compradores</Link>].filter(Boolean).reduce((a, b) => [a, ' o ', b])}.</>}</p>
      {editando && <ModalEditarPlan plan={editando} alCerrar={() => setEditando(null)} alGuardar={m.guardarPlan} />}
    </>
  )
}

/* ---------- Cupones (P-46, D-9) ---------- */

const APLICA = { comprador: 'Compradores', fabricante: 'Fabricantes', ambos: 'Compradores y fabricantes' }
const FILTROS_CUPONES = [
  { clave: 'aplica', etiqueta: 'Aplica a', todos: 'Todos', valor: (c) => APLICA[c.aplica_a] },
  { clave: 'activo', etiqueta: 'Estado', todos: 'Activos e inactivos', valor: (c) => (c.activo ? 'Activo' : 'Inactivo') },
]
const vigente = (c) => c.activo && (!c.desde || c.desde <= hoy()) && (!c.hasta || c.hasta >= hoy())
const TARJETAS_CUPONES = [
  { clave: 'vigentes', prueba: vigente },
  { clave: 'usados', prueba: (c) => c.usos > 0 },
  { clave: 'inactivos', prueba: (c) => !vigente(c) },
]
const TEXTO_CUPONES = (c) => [c.codigo, c.descripcion]

function ModalCupon({ cupon, alGuardar, alCerrar }) {
  const [d, setD] = useState(cupon ? { ...cupon, desde: cupon.desde ?? '', hasta: cupon.hasta ?? '', usos_maximos: cupon.usos_maximos ?? '' }
    : { codigo: '', descripcion: '', porcentaje: 10, desde: '', hasta: '', usos_maximos: '', aplica_a: 'ambos', todos_los_cobros: false, activo: true })
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const set = (k) => (e) => setD({ ...d, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const guardar = async (e) => {
    e.preventDefault()
    setGuardando(true); setErrores({}); setMensaje(null)
    const nulo = (v) => (v === '' ? null : v)
    try {
      await alGuardar(cupon?.id, { ...d, desde: nulo(d.desde), hasta: nulo(d.hasta), usos_maximos: nulo(d.usos_maximos) })
      alCerrar()
    } catch (x) { setErrores(erroresCampos(x)); setMensaje(mensajeError(x)) } finally { setGuardando(false) }
  }
  return (
    <Modal abierto titulo={cupon ? `Editar cupón ${cupon.codigo}` : 'Nuevo cupón'} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-cupon" cargando={guardando}>Guardar</Boton></>}>
      <form id="form-cupon" onSubmit={guardar} className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Código" required maxLength={30} value={d.codigo} onChange={(e) => setD({ ...d, codigo: e.target.value.toUpperCase() })} error={errores.codigo}
          disabled={cupon?.usado} ayuda={cupon?.usado ? 'Ya se usó: el código y el descuento no cambian.' : 'Letras, números, guion o guion bajo.'} />
        <Campo etiqueta="Descuento (%)" type="number" min="1" max="100" step="0.01" required value={d.porcentaje} onChange={set('porcentaje')} error={errores.porcentaje} disabled={cupon?.usado} />
        <Campo className="sm:col-span-2" etiqueta="Descripción" required maxLength={160} value={d.descripcion} onChange={set('descripcion')} error={errores.descripcion} />
        <Campo etiqueta="Vigente desde" type="date" value={d.desde} onChange={set('desde')} error={errores.desde} ayuda="Vacío: desde hoy." />
        <Campo etiqueta="Vigente hasta" type="date" value={d.hasta} onChange={set('hasta')} error={errores.hasta} ayuda="Vacío: sin fecha de fin." />
        <Campo etiqueta="Usos máximos" type="number" min="1" value={d.usos_maximos} onChange={set('usos_maximos')} error={errores.usos_maximos} ayuda="Empresas distintas. Vacío: sin límite." />
        <Campo etiqueta="Aplica a" opciones={Object.entries(APLICA).map(([value, label]) => ({ value, label }))} value={d.aplica_a} onChange={set('aplica_a')} error={errores.aplica_a} />
        <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={d.todos_los_cobros} onChange={set('todos_los_cobros')} className="mt-1" />
          <span>Todos los cobros: la misma empresa lo puede usar en cada pago. Si no, solo en su primer pago con el cupón.</span></label>
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={d.activo} onChange={set('activo')} />Activo</label>
        {mensaje && <p className="text-sm text-peligro sm:col-span-2" role="alert">{mensaje}</p>}
      </form>
    </Modal>
  )
}

function Cupones({ m }) {
  const [editando, setEditando] = useState(null)
  const [borrando, setBorrando] = useState(null)
  const f = useFiltrosLista(m.cupones.datos, { filtros: FILTROS_CUPONES, tarjetas: TARJETAS_CUPONES, texto: TEXTO_CUPONES })
  const tarjeta = (clave) => ({ valor: m.cupones.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })
  const columnas = [
    { clave: 'codigo', titulo: 'Cupón', render: (c) => <><div className="font-mono font-medium">{c.codigo}</div><div className="text-xs text-texto-suave">{c.descripcion}</div></> },
    { clave: 'porcentaje', titulo: 'Descuento', render: (c) => <>{c.porcentaje} %<div className="text-xs text-texto-suave">{c.todos_los_cobros ? 'En todos los pagos' : 'Una vez por empresa'}</div></> },
    { clave: 'vigencia', titulo: 'Vigencia', render: (c) => (c.desde || c.hasta ? `${c.desde ? fecha(c.desde) : 'Hoy'} – ${c.hasta ? fecha(c.hasta) : 'sin fin'}` : 'Sin fechas') },
    { clave: 'usos', titulo: 'Usos', render: (c) => <>{c.usos_maximos ? `${c.empresas} de ${c.usos_maximos} empresas` : `${c.empresas} ${c.empresas === 1 ? 'empresa' : 'empresas'}`}<div className="text-xs text-texto-suave">{APLICA[c.aplica_a]}</div></> },
    { clave: 'estado', titulo: 'Estado', render: (c) => <Insignia>{vigente(c) ? 'Activo' : 'Inactivo'}</Insignia> },
    {
      clave: 'acciones', titulo: '', className: 'text-right', render: (c) => (
        <div className="flex justify-end gap-1">
          <button type="button" onClick={() => setEditando(c)} className="rounded-control p-1.5 text-texto-suave hover:bg-superficie-alt" aria-label={`Editar cupón ${c.codigo}`}><Pencil className="size-4" /></button>
          {!c.usado && <button type="button" onClick={() => setBorrando(c)} className="rounded-control p-1.5 text-texto-suave hover:bg-superficie-alt" aria-label={`Eliminar cupón ${c.codigo}`}><Trash2 className="size-4" /></button>}
        </div>
      ),
    },
  ]
  if (m.cupones.error) return <MensajeError mensaje={m.cupones.error} alReintentar={m.cupones.recargar} />
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <TarjetaIndicador etiqueta="Vigentes" icono={Tag} detalle="Se pueden usar hoy" {...tarjeta('vigentes')} />
        <TarjetaIndicador etiqueta="Usados" icono={CheckCircle2} detalle="Con al menos un pago" {...tarjeta('usados')} />
        <TarjetaIndicador etiqueta="Inactivos o vencidos" icono={XCircle} detalle="No se pueden usar" {...tarjeta('inactivos')} />
      </div>
      <div className="mb-3 flex justify-end"><Boton icono={Plus} onClick={() => setEditando('nuevo')}>Nuevo cupón</Boton></div>
      <BarraFiltros f={f} placeholder="Buscar código o descripción" />
      <Tabla columnas={columnas} filas={f.filtrados} cargando={m.cupones.cargando}
        vacio={f.activos ? 'Ningún cupón coincide con los filtros.' : 'Todavía no hay cupones.'} />
      {editando && <ModalCupon cupon={editando === 'nuevo' ? null : editando} alGuardar={m.guardarCupon} alCerrar={() => setEditando(null)} />}
      <ConfirmarAccion abierto={Boolean(borrando)} titulo="Eliminar cupón" peligro textoConfirmar="Eliminar"
        mensaje={`Se elimina el cupón ${borrando?.codigo}. Lo puedes recuperar desde la Papelera.`}
        alConfirmar={async () => { if (await m.eliminarCupon(borrando.id)) setBorrando(null) }} alCerrar={() => setBorrando(null)} />
    </>
  )
}

/* ---------- Tipo de cambio (P-44, D-8) ---------- */

function TipoCambio({ m }) {
  const [d, setD] = useState({ fecha: hoy(), valor: '' })
  const [errores, setErrores] = useState({})
  const [guardando, setGuardando] = useState(false)
  const ultimo = m.tiposCambio.datos?.[0]
  const registrar = async (e) => {
    e.preventDefault()
    setGuardando(true); setErrores({})
    try { await m.registrarTipoCambio(d); setD({ fecha: hoy(), valor: '' }) } catch (x) { setErrores(erroresCampos(x)) } finally { setGuardando(false) }
  }
  const columnas = [
    { clave: 'fecha', titulo: 'Fecha', render: (t) => fecha(t.fecha) },
    { clave: 'valor', titulo: 'Soles por US$', render: (t) => `S/ ${t.valor.toFixed(4)}` },
    { clave: 'registrado_por', titulo: 'Registró', render: (t) => t.registrado_por ?? '—' },
  ]
  if (m.tiposCambio.error) return <MensajeError mensaje={m.tiposCambio.error} alReintentar={m.tiposCambio.recargar} />
  return (
    <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
      <Tarjeta titulo="Registrar el tipo de cambio">
        <p className="mb-3 text-sm text-texto-suave">{ultimo ? <>Los pagos en soles usan el último: <b>S/ {ultimo.valor}</b> del {fecha(ultimo.fecha)}.</> : 'Sin tipo de cambio, las empresas solo pueden pagar en dólares.'}</p>
        <form onSubmit={registrar} className="flex flex-col gap-3">
          <Campo etiqueta="Fecha" type="date" required max={hoy()} value={d.fecha} onChange={(e) => setD({ ...d, fecha: e.target.value })} error={errores.fecha} />
          <Campo etiqueta="Soles por 1 US$" type="number" min="0.5" max="100" step="0.0001" required value={d.valor} onChange={(e) => setD({ ...d, valor: e.target.value })} error={errores.valor} />
          <Boton type="submit" cargando={guardando}>Registrar</Boton>
        </form>
      </Tarjeta>
      <Tarjeta titulo="Últimos registrados">
        <Tabla columnas={columnas} filas={m.tiposCambio.datos ?? []} cargando={m.tiposCambio.cargando} vacio="Todavía no hay tipos de cambio." />
      </Tarjeta>
    </div>
  )
}

/** Enlace de pago (V10): JCB lo genera, lo copia y lo envía a la empresa por el medio que use. */
function EnlacePago({ planes, alCerrar }) {
  const { empresas, crear } = useEnlacesPago()
  if (empresas.error) return <Modal abierto titulo="Enlace de pago de la membresía" alCerrar={alCerrar}><MensajeError mensaje={empresas.error} alReintentar={empresas.recargar} /></Modal>
  if (!empresas.datos) return null
  return <ModalEnlacePago empresas={empresas.datos} planes={planes} meses={[1, 3, 6, 12]} alCrear={crear} alCerrar={alCerrar} />
}

export default function Membresias() {
  const m = useMembresias()
  const [pestana, setPestana] = useState('cobros')
  const [enlace, setEnlace] = useState(false)
  const pendientes = m.cobros.datos?.cobros.filter((c) => c.estado === COBRO.PENDIENTE).length
  const opciones = PESTANAS.map((p) => (p.clave === 'cobros' && pendientes ? { ...p, etiqueta: `Cobros (${pendientes})` } : p))
  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina titulo="Membresías" descripcion="Cobros de los planes, planes, cupones y tipo de cambio. Los montos se muestran sin impuesto."
        acciones={<><Boton variante="secundario" icono={Link2} disabled={!m.planes.datos} onClick={() => setEnlace(true)}>Enlace de pago</Boton>
          <BotonActualizar alActualizar={() => { m.planes.recargar(); m.cobros.recargar(); m.cupones.recargar(); m.tiposCambio.recargar() }} cargando={m.cobros.cargando} /></>} />
      {enlace && <EnlacePago planes={m.planes.datos} alCerrar={() => setEnlace(false)} />}
      <div>
        <Pestanas opciones={opciones} activa={pestana} alCambiar={setPestana} />
        {pestana === 'cobros' && <Cobros m={m} />}
        {pestana === 'planes' && <Planes m={m} />}
        {pestana === 'cupones' && <Cupones m={m} />}
        {pestana === 'cambio' && <TipoCambio m={m} />}
      </div>
    </div>
  )
}
