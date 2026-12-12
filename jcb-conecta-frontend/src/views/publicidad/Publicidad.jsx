import { CalendarCheck, Clock, Megaphone, Paperclip, Pencil, XCircle } from 'lucide-react'
import { useState } from 'react'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Campo from '../../components/common/Campo'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Tabla from '../../components/common/Tabla'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import usePublicidad from '../../hooks/usePublicidad'
import { PUBLICIDAD } from '../../utils/estados'
import { erroresCampos, mensajeError } from '../../utils/errores'
import { fecha, fechaHora, monto, montoCobro } from '../../utils/formato'

const FILTROS = [
  { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (c) => c.estado, opciones: Object.values(PUBLICIDAD).map((e) => ({ value: e, label: e })) },
  { clave: 'espacio', etiqueta: 'Espacio', todos: 'Todos los espacios', valor: (c) => c.espacio },
  { clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes', valor: (c) => c.fabricante },
]
const TARJETAS = [
  { clave: 'solicitadas', prueba: (c) => c.estado === PUBLICIDAD.SOLICITADO },
  { clave: 'activas', prueba: (c) => c.estado === PUBLICIDAD.ACTIVO },
  { clave: 'programadas', prueba: (c) => c.estado === PUBLICIDAD.APROBADO },
  { clave: 'vencidas', prueba: (c) => c.estado === PUBLICIDAD.VENCIDO },
]
const TEXTO = (c) => [c.codigo, c.fabricante, c.espacio, c.categoria, c.cobro?.referencia]

function ModalEspacio({ espacio, alGuardar, alCerrar }) {
  const [d, setD] = useState({ nombre: espacio.nombre, descripcion: espacio.descripcion ?? '', cupos: espacio.cupos, precio_dia: espacio.precio_dia, activo: espacio.activo })
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const set = (k) => (e) => setD({ ...d, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const guardar = async (e) => {
    e.preventDefault()
    setGuardando(true); setErrores({}); setMensaje(null)
    try { await alGuardar(espacio.id, d); alCerrar() } catch (x) { setErrores(erroresCampos(x)); setMensaje(mensajeError(x)) } finally { setGuardando(false) }
  }
  return (
    <Modal abierto titulo={`Editar «${espacio.nombre}»`} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-espacio" cargando={guardando}>Guardar</Boton></>}>
      <form id="form-espacio" onSubmit={guardar} className="grid gap-3 sm:grid-cols-2">
        <Campo className="sm:col-span-2" etiqueta="Nombre" required maxLength={120} value={d.nombre} onChange={set('nombre')} error={errores.nombre} />
        <Campo className="sm:col-span-2" etiqueta="Descripción para el fabricante" maxLength={255} value={d.descripcion} onChange={set('descripcion')} error={errores.descripcion} />
        <Campo etiqueta="Precio por día (US$)" type="number" min="0" step="0.01" required value={d.precio_dia} onChange={set('precio_dia')} error={errores.precio_dia} ayuda="Sin impuesto." />
        <Campo etiqueta={espacio.ubicacion === 'categoria' ? 'Marcas por categoría' : 'Marcas a la vez'} type="number" min="1" max="20" required value={d.cupos} onChange={set('cupos')} error={errores.cupos} />
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={d.activo} onChange={set('activo')} />Activo: los fabricantes lo pueden contratar y se muestra a los compradores.</label>
        {mensaje && <p className="text-sm text-peligro sm:col-span-2" role="alert">{mensaje}</p>}
      </form>
    </Modal>
  )
}

export default function Publicidad() {
  const p = usePublicidad()
  const [resolviendo, setResolviendo] = useState(null)
  const [nota, setNota] = useState('')
  const [ordenando, setOrdenando] = useState(null)
  const [orden, setOrden] = useState('')
  const [espacio, setEspacio] = useState(null)
  const f = useFiltrosLista(p.datos?.contrataciones, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: p.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  const columnas = [
    { clave: 'fabricante', titulo: 'Fabricante', render: (c) => <><div className="font-medium">{c.fabricante}</div><div className="text-xs text-texto-suave">{c.codigo} · {fechaHora(c.fecha)}</div></> },
    { clave: 'espacio', titulo: 'Espacio', render: (c) => <>{c.espacio}{c.categoria && <div className="text-xs text-texto-suave">Categoría {c.categoria}</div>}</> },
    { clave: 'fechas', titulo: 'Fechas', render: (c) => <>{fecha(c.desde)} – {fecha(c.hasta)}<div className="text-xs text-texto-suave">{c.dias} días · {monto(c.precio_dia)} por día</div></> },
    { clave: 'pago', titulo: 'Pago', render: (c) => (c.cobro ? <>{montoCobro(c.cobro)}<div className="text-xs text-texto-suave">Ref. {c.cobro.referencia ?? '—'}</div></> : '—') },
    { clave: 'estado', titulo: 'Estado', render: (c) => <><Insignia>{c.estado}</Insignia>{c.nota && <div className="text-xs text-texto-suave">{c.nota}</div>}</> },
    { clave: 'orden', titulo: 'Orden', render: (c) => ([PUBLICIDAD.ACTIVO, PUBLICIDAD.APROBADO].includes(c.estado)
      ? <button type="button" className="inline-flex items-center gap-1 rounded-control px-2 py-1 text-sm hover:bg-superficie-alt" onClick={() => { setOrden(c.orden ?? ''); setOrdenando(c) }}
        aria-label={`Cambiar el orden de ${c.codigo}`}>{c.orden ?? 'Rota'}<Pencil className="size-3.5 text-texto-suave" /></button> : '—') },
    {
      clave: 'acciones', titulo: '', className: 'text-right', render: (c) => (
        <div className="flex justify-end gap-2">
          {c.cobro?.comprobante && <Boton tamano="sm" variante="fantasma" icono={Paperclip} onClick={() => p.verVoucher(c.cobro)}>Voucher</Boton>}
          {c.estado === PUBLICIDAD.SOLICITADO && <>
            <Boton variante="secundario" tamano="sm" onClick={() => { setNota(''); setResolviendo({ c, tipo: 'rechazar' }) }}>Rechazar</Boton>
            <Boton tamano="sm" onClick={() => setResolviendo({ c, tipo: 'aprobar' })}>Aprobar</Boton>
          </>}
        </div>
      ),
    },
  ]

  const confirmar = async () => {
    const ok = resolviendo.tipo === 'aprobar' ? await p.aprobar(resolviendo.c.id) : await p.rechazar(resolviendo.c.id, nota)
    if (ok) setResolviendo(null)
  }

  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina titulo="Publicidad" descripcion="Espacios pagados por los fabricantes. Siempre se muestran con la etiqueta «Publicidad», separados de las recomendaciones."
        acciones={<BotonActualizar alActualizar={p.recargar} cargando={p.cargando} />} />
      {p.error && <MensajeError mensaje={p.error} alReintentar={p.recargar} />}
      {!p.datos ? <Cargando /> : (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            {p.datos.espacios.map((e) => (
              <div key={e.id} className="flex flex-col gap-2 rounded-tarjeta border border-borde bg-superficie p-4">
                <div className="flex items-start justify-between gap-2">
                  <div><b>{e.nombre}</b><div className="text-xs text-texto-suave">{e.descripcion}</div></div>
                  <button type="button" onClick={() => setEspacio(e)} className="rounded-control p-1.5 text-texto-suave hover:bg-superficie-alt" aria-label={`Editar ${e.nombre}`}><Pencil className="size-4" /></button>
                </div>
                <div className="text-lg font-semibold">{monto(e.precio_dia)} <span className="text-sm font-normal text-texto-suave">por día</span></div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-texto-suave">{e.ubicacion === 'categoria' ? `${e.ocupados_hoy} categorías con marca hoy · 1 por categoría` : `${e.ocupados_hoy} de ${e.cupos} marcas hoy`}</span>
                  {!e.activo && <Insignia>Inactivo</Insignia>}
                </div>
              </div>
            ))}
          </div>
          <Tarjeta titulo="Contrataciones">
            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <TarjetaIndicador etiqueta="Por aprobar" icono={Clock} detalle="Verifica el pago y el cupo" {...tarjeta('solicitadas')} />
              <TarjetaIndicador etiqueta="Activas" icono={Megaphone} detalle="Se muestran hoy" {...tarjeta('activas')} />
              <TarjetaIndicador etiqueta="Programadas" icono={CalendarCheck} detalle="Aprobadas, empiezan después" {...tarjeta('programadas')} />
              <TarjetaIndicador etiqueta="Vencidas" icono={XCircle} detalle="Terminaron sus días" {...tarjeta('vencidas')} />
            </div>
            <BarraFiltros f={f} placeholder="Buscar código, fabricante, espacio o referencia" />
            <Tabla columnas={columnas} filas={f.filtrados} cargando={p.cargando}
              vacio={f.activos ? 'Ninguna contratación coincide con los filtros.' : 'Todavía no hay contrataciones de publicidad.'} />
            <p className="mt-3 text-xs text-texto-suave">Orden: las marcas con número se muestran primero, de menor a mayor. Las que dicen «Rota» cambian de lugar en cada carga.</p>
          </Tarjeta>
        </>
      )}
      <Modal abierto={Boolean(resolviendo)} titulo={resolviendo?.tipo === 'aprobar' ? 'Aprobar publicidad' : 'Rechazar publicidad'} alCerrar={() => setResolviendo(null)}
        pie={<><Boton variante="secundario" onClick={() => setResolviendo(null)}>Cancelar</Boton>
          <Boton variante={resolviendo?.tipo === 'aprobar' ? 'primario' : 'peligro'} onClick={confirmar} disabled={resolviendo?.tipo === 'rechazar' && !nota.trim()}>
            {resolviendo?.tipo === 'aprobar' ? 'Aprobar' : 'Rechazar'}</Boton></>}>
        {resolviendo && <div className="flex flex-col gap-3 text-sm">
          <p><b>{resolviendo.c.fabricante}</b> · {resolviendo.c.codigo}: «{resolviendo.c.espacio}»{resolviendo.c.categoria && ` en ${resolviendo.c.categoria}`}, del {fecha(resolviendo.c.desde)} al {fecha(resolviendo.c.hasta)}, {resolviendo.c.cobro && montoCobro(resolviendo.c.cobro)}.</p>
          {resolviendo.tipo === 'aprobar'
            ? <p className="text-texto-suave">Confirma que el dinero llegó a la cuenta de JCB. Si la fecha de inicio ya pasó, empieza hoy con los mismos días.</p>
            : <Campo etiqueta="Motivo" required maxLength={255} value={nota} onChange={(e) => setNota(e.target.value)} ayuda="El fabricante lo verá en Mi publicidad." />}
        </div>}
      </Modal>
      <Modal abierto={Boolean(ordenando)} titulo={`Orden de exposición de ${ordenando?.codigo ?? ''}`} alCerrar={() => setOrdenando(null)}
        pie={<><Boton variante="secundario" onClick={() => setOrdenando(null)}>Cancelar</Boton>
          <Boton onClick={async () => { if (await p.ordenar(ordenando.id, orden === '' ? null : Number(orden))) setOrdenando(null) }}>Guardar</Boton></>}>
        <Campo etiqueta="Orden" type="number" min="1" max="99" value={orden} onChange={(e) => setOrden(e.target.value)} ayuda="1 se muestra primero. Vacío: rota con las demás." />
      </Modal>
      {espacio && <ModalEspacio espacio={espacio} alGuardar={p.guardarEspacio} alCerrar={() => setEspacio(null)} />}
    </div>
  )
}
