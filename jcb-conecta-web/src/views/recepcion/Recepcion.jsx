import { AlertTriangle, Check, Minus, PackageCheck, PackageOpen, Plus, Truck, Warehouse } from 'lucide-react'
import { useState } from 'react'
import { Link } from '@/navegacion'
import MapaUbicaciones from '../../components/almacen/MapaUbicaciones'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Campo from '../../components/common/Campo'
import { Esqueleto } from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Paginacion from '../../components/common/Paginacion'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import { useAuth } from '../../context/AuthContext'
import useRecepcion from '../../hooks/useRecepcion'
import { fecha, monto } from '../../utils/formato'
import { RECEPCION } from '../../utils/estados'
import { NombreEmpresa, NombreOrden, NombreProducto } from '../../components/vida/Enlaces'
import ImagenProducto from '../../components/vida/ImagenProducto'
import Nota from '../../components/vida/Nota'

const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' })

/* Filtros y tarjetas dinámicas: los aplica y los cuenta la API sobre todas las órdenes despachadas. */
const LISTA = {
  filtros: [
    { clave: 'logistica', etiqueta: 'Estado logístico', todos: 'Todos los estados' },
    { clave: 'recepcion', etiqueta: 'Recepción', todos: 'Toda recepción' },
    { clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes' },
    { clave: 'comprador', etiqueta: 'Comprador', todos: 'Todos los compradores' },
  ],
  tarjetas: ['por_recibir', 'en_almacen', 'entregadas', 'con_observaciones'],
}

/** Recepción e inspección (JCB, F2-3): órdenes despachadas por recibir, su inspección y el estado logístico de cada orden. */
export default function Recepcion() {
  const rec = useRecepcion(LISTA)
  const r = rec.lista
  const [orden, setOrden] = useState(null)
  const { f } = r
  const tarjeta = (clave) => ({ valor: r.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  return (
    <div>
      <EncabezadoPagina titulo="Recepción e inspección" descripcion="Cuenta, revisa y guarda. Al terminar, la orden avanza a «Recibido en JCB», se crea el lote y todos se enteran."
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
          {!r.datos ? <Esqueleto /> : !r.datos.ordenes.length ? <EstadoVacio mensaje={f.activos ? 'Ninguna orden coincide con los filtros.' : 'No hay mercadería en camino.'} detalle={f.activos ? undefined : 'Cuando un fabricante despache, aparecerá aquí.'} /> : (
            <ul className={`grid gap-3 xl:grid-cols-2 ${r.cargando ? 'opacity-70' : ''}`}>
              {r.datos.ordenes.map((o, i) => <li key={o.id} className="entra min-w-0" style={{ '--i': i }}><TarjetaRecepcion o={o} alRecibir={() => setOrden(o)} /></li>)}
            </ul>
          )}
          <Paginacion paginacion={r.paginacion} alCambiar={r.irAPagina} />
        </>
      )}
      {orden && <ModalRecepcion key={orden.id} orden={orden} ubicaciones={r.datos?.ubicaciones ?? []} guardado={r.datos?.guardado ?? []} puntos={r.datos?.puntos_control ?? []} responsables={r.datos?.responsables ?? []}
        alCerrar={() => setOrden(null)} alRegistrar={rec.registrar} />}
    </div>
  )
}

function TarjetaRecepcion({ o, alRecibir }) {
  return (
    <article className="flex h-full gap-4 rounded-tarjeta border border-borde bg-superficie p-4 text-sm">
      <ImagenProducto src={o.imagen} nombre={o.producto} className="size-20 shrink-0 rounded-control sm:size-24" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className={`flex items-center gap-2 ${o.puede_recibir ? 'text-acento-fuerte' : 'text-texto-suave'}`}><Truck className="size-4 shrink-0" aria-hidden /><span>{o.logistica}{o.puede_recibir && o.despacho && ` · despachado ${fecha(o.despacho)}`}</span></div>
        <b className="text-lg leading-tight">{o.cantidad.toLocaleString('es-PE')} unidades</b>
        <div className="text-texto-suave"><NombreOrden id={o.id} className="font-semibold text-texto">{o.codigo}</NombreOrden> · <NombreProducto id={o.producto_id}>{o.producto}</NombreProducto></div>
        <div className="text-texto-suave"><NombreEmpresa tipo="fabricante" id={o.fabricante_id}>{o.fabricante}</NombreEmpresa> → <NombreEmpresa tipo="comprador" id={o.comprador_id}>{o.comprador}</NombreEmpresa></div>
        <div className="text-xs text-texto-suave">Entrega prometida {fecha(o.entrega_prometida)}</div>
        {o.recepcion && <div className="mt-1"><CeldaInspeccion recepcion={o.recepcion} inspeccion={o.inspeccion} /></div>}
        {o.puede_recibir && <Boton className="mt-2 h-12 self-start" icono={PackageOpen} onClick={alRecibir}>Recibir ahora</Boton>}
      </div>
    </article>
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

const PASOS = ['Contar', 'Revisar', 'Guardar']
/** El paso donde está cada dato, para volver a él si la API pide corregirlo. */
const PASO_DE = { fecha: 0, bultos: 0, peso_kg: 0, unidades: 0, variantes: 0, puntos: 1, observaciones: 1 }

/**
 * Recepción con inspección (P-53) en tres pasos, para usarla de pie con el celular: contar por talla y color, revisar los puntos de
 * control y elegir dónde se guarda. El estado se calcula: «Con observaciones» si faltan unidades o un punto no es conforme.
 */
function ModalRecepcion({ orden, ubicaciones, guardado, puntos, responsables, alCerrar, alRegistrar }) {
  const { usuario } = useAuth()
  const [paso, setPaso] = useState(0)
  const [datos, setDatos] = useState(() => ({ fecha: hoy(), bultos: '', peso_kg: '', observaciones: '', responsable_id: '',
    ubicacion_id: (ubicaciones.find((u) => !guardado.some((g) => g.ubicacion === u.codigo)) ?? ubicaciones[0])?.id ?? '' }))
  const [unidades, setUnidades] = useState(() => Object.fromEntries(orden.variantes.map((v) => [claveVariante(v), v.cantidad])))
  const [controles, setControles] = useState({}) // id: { conforme, nota }
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  const cambiar = (k) => (e) => setDatos((d) => ({ ...d, [k]: e.target.value }))
  const mover = (k, n, maximo = Infinity) => setDatos((d) => ({ ...d, [k]: String(Math.min(maximo, Math.max(1, (Number(d[k]) || 0) + n))) }))
  const contar = (v, n) => setUnidades((u) => ({ ...u, [claveVariante(v)]: Math.min(v.cantidad, Math.max(0, n)) }))

  const recibidas = orden.variantes.reduce((t, v) => t + (Number(unidades[claveVariante(v)]) || 0), 0)
  const faltan = orden.cantidad - recibidas
  const mal = puntos.filter((p) => controles[p.id]?.conforme === false)
  const sinRevisar = puntos.filter((p) => !(p.id in controles)).length
  const sinNota = mal.some((p) => !controles[p.id].nota.trim())
  const ubicacion = ubicaciones.find((u) => u.id === datos.ubicacion_id)
  const bloqueado = [!datos.fecha || !(Number(datos.bultos) > 0) || !(Number(datos.peso_kg) > 0) || recibidas === 0, sinRevisar > 0 || sinNota, !ubicacion][paso]

  const guardar = async () => {
    setEnviando(true)
    const r = await alRegistrar(orden.id, {
      ...datos,
      responsable_id: datos.responsable_id || null,
      variantes: orden.variantes.map((v) => ({ color: v.color, talla: v.talla, cantidad: Number(unidades[claveVariante(v)]) || 0 })),
      puntos: puntos.map((p) => ({ punto_control_id: p.id, conforme: controles[p.id].conforme, nota: controles[p.id].conforme ? null : controles[p.id].nota })),
    })
    setEnviando(false)
    setErrores(r.errores)
    if (r.ok) { alCerrar(); return }
    const primero = Object.keys(r.errores)[0]?.split('.')[0]
    if (primero in PASO_DE) setPaso(PASO_DE[primero])
  }

  return (
    <Modal abierto icono={PackageOpen} titulo={`Recibir ${orden.codigo}`} alCerrar={alCerrar} ancho="max-w-2xl"
      pie={<>{paso === 0 ? <Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton> : <Boton variante="secundario" onClick={() => setPaso(paso - 1)}>Atrás</Boton>}
        {paso < 2 ? <Boton disabled={bloqueado} onClick={() => setPaso(paso + 1)}>Seguir</Boton> : <Boton variante="acento" cargando={enviando} disabled={bloqueado} onClick={guardar}>{ubicacion ? `Guardar en ${ubicacion.codigo}` : 'Elige una ubicación'}</Boton>}</>}>
      <ol className="mb-5 grid grid-cols-3 gap-2 text-sm">
        {PASOS.map((p, i) => <li key={p} aria-current={i === paso ? 'step' : undefined}><div className={`mb-1 h-1.5 rounded-full transition ${i <= paso ? 'bg-acento' : 'bg-borde'}`} aria-hidden /><span className={i === paso ? 'font-semibold' : 'text-texto-suave'}>{p}</span></li>)}
      </ol>
      <div key={paso} className="entra flex flex-col gap-3">
        {paso === 0 && (
          <>
            <p className="text-sm">{orden.fabricante} despachó <b>{orden.cantidad.toLocaleString('es-PE')} unidades</b> de {orden.producto}.</p>
            {orden.variantes.map((v) => (
              <Contador key={claveVariante(v)} nombre={nombreVariante(v)} detalle={`Pedidas ${v.cantidad.toLocaleString('es-PE')}`} valor={unidades[claveVariante(v)]} alSumar={(n) => contar(v, (Number(unidades[claveVariante(v)]) || 0) + n)}
                alEscribir={(t) => (t === '' ? setUnidades((u) => ({ ...u, [claveVariante(v)]: '' })) : contar(v, Number(t)))} />
            ))}
            {(errores.unidades || errores.variantes) && <p className="text-xs text-peligro" role="alert">{errores.unidades || errores.variantes}</p>}
            {faltan > 0 ? <Nota>Faltan {faltan.toLocaleString('es-PE')} unidades. Al guardar se abrirá un reclamo y se propondrá un ajuste al saldo del fabricante, que aprueba otra persona.</Nota>
              : <p className="flex items-center gap-2 text-sm text-exito"><Check className="size-4 shrink-0" aria-hidden />La cantidad está completa.</p>}
            <Contador nombre="Bultos" valor={datos.bultos} alSumar={(n) => mover('bultos', n)} alEscribir={(t) => setDatos((d) => ({ ...d, bultos: t }))} error={errores.bultos} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo etiqueta="Peso (kg)" type="number" inputMode="decimal" min="0.01" step="0.01" value={datos.peso_kg} onChange={cambiar('peso_kg')} error={errores.peso_kg} />
              <Campo etiqueta="Fecha de recepción" type="date" max={hoy()} value={datos.fecha} onChange={cambiar('fecha')} error={errores.fecha} />
            </div>
          </>
        )}
        {paso === 1 && (
          <>
            {puntos.map((p) => {
              const c = controles[p.id]
              const poner = (cambio) => setControles((x) => ({ ...x, [p.id]: { nota: '', ...c, ...cambio } }))
              return (
                <div key={p.id} role="group" aria-label={p.nombre} className="rounded-tarjeta border border-borde p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0 flex-1 basis-40"><b className="block">{p.nombre}</b>{p.descripcion && <span className="text-texto-suave">{p.descripcion}</span>}</span>
                    <span className="flex gap-1.5">
                      {[[true, 'Bien', 'bg-exito text-white border-exito'], [false, 'Con falla', 'bg-peligro text-white border-peligro']].map(([v, etiqueta, clase]) => (
                        <button key={etiqueta} type="button" aria-pressed={c?.conforme === v} onClick={() => poner({ conforme: v })} className={`h-12 rounded-control border px-4 font-medium transition active:scale-95 ${c?.conforme === v ? clase : 'border-borde bg-superficie hover:border-acento'}`}>{etiqueta}</button>
                      ))}
                    </span>
                  </div>
                  {c?.conforme === false && <Campo className="entra mt-3" etiqueta="Qué no está bien" maxLength={300} value={c.nota} onChange={(e) => poner({ nota: e.target.value })} />}
                </div>
              )
            })}
            {errores.puntos && <p className="text-xs text-peligro" role="alert">{errores.puntos}</p>}
            {mal.length > 0 && <Nota>Se registrará «{RECEPCION.CON_OBSERVACIONES}», se abrirá un reclamo y se avisará al fabricante.</Nota>}
            <Campo etiqueta="Observaciones (opcional)" como="textarea" rows={2} maxLength={1000} value={datos.observaciones} onChange={cambiar('observaciones')} error={errores.observaciones} />
          </>
        )}
        {paso === 2 && (
          <>
            <p className="text-sm">Toca dónde la guardas. Las casillas oscuras ya tienen mercadería.</p>
            <MapaUbicaciones ubicaciones={ubicaciones} guardado={guardado} elegida={ubicacion?.codigo} alTocar={(u) => setDatos((d) => ({ ...d, ubicacion_id: u.id }))} />
            {errores.ubicacion_id && <p className="text-xs text-peligro" role="alert">{errores.ubicacion_id}</p>}
            <Campo etiqueta="Responsable" error={errores.responsable_id} value={datos.responsable_id} onChange={cambiar('responsable_id')} opciones={[{ value: '', label: 'Yo' }, ...responsables.filter((u) => u.id !== usuario?.id).map((u) => ({ value: u.id, label: u.nombre }))]} />
            <p className="rounded-control bg-superficie-alt p-3 text-sm">Recibidas <b>{recibidas.toLocaleString('es-PE')}</b> de {orden.cantidad.toLocaleString('es-PE')} u. · {datos.bultos} bultos · {datos.peso_kg} kg · <b>{faltan || mal.length ? RECEPCION.CON_OBSERVACIONES : RECEPCION.CONFORME}</b></p>
          </>
        )}
      </div>
    </Modal>
  )
}

/** Cantidad con botones grandes, de 48 px, y campo para escribirla. */
function Contador({ nombre, detalle, valor, alSumar, alEscribir, error }) {
  const boton = 'grid size-12 shrink-0 place-items-center rounded-full bg-primario/8 transition hover:bg-primario/15 active:scale-90'
  return (
    <div>
      <div className="flex items-center justify-between gap-2 rounded-tarjeta border border-borde p-2 pl-3 text-sm">
        <span className="min-w-0"><b className="block font-medium">{nombre}</b>{detalle && <span className="text-xs text-texto-suave">{detalle}</span>}</span>
        <span className="flex items-center gap-1.5">
          <button type="button" className={boton} aria-label={`Quitar 1 de ${nombre}`} onClick={() => alSumar(-1)}><Minus className="size-5" aria-hidden /></button>
          <input type="number" inputMode="numeric" min="0" aria-label={nombre} value={valor} onChange={(e) => alEscribir(e.target.value)} className="cifra h-12 w-20 rounded-control border border-borde bg-superficie text-center text-xl font-semibold outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" />
          <button type="button" className={boton} aria-label={`Sumar 1 a ${nombre}`} onClick={() => alSumar(1)}><Plus className="size-5" aria-hidden /></button>
        </span>
      </div>
      {error && <p className="mt-1 text-xs text-peligro" role="alert">{error}</p>}
    </div>
  )
}
