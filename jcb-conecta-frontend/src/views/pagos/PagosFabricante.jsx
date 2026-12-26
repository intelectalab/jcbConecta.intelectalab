import { BadgeCheck, CircleDollarSign, HandCoins, Paperclip, Wallet } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Cargando from '../../components/common/Cargando'
import Campo from '../../components/common/Campo'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import CuentaBancaria from '../../components/empresas/CuentaBancaria'
import Pestanas from '../../components/common/Pestanas'
import Tabla from '../../components/common/Tabla'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import ModalMotivo from '../../components/pagos/ModalMotivo'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { usePagosFabricante } from '../../hooks/useLogistica'
import { AJUSTE, ESTADO_PAGO, SOLICITUD_PAGO } from '../../utils/estados'
import { fecha, monto } from '../../utils/formato'
import { AYUDA_ARCHIVO } from '../../utils/limitesArchivo'
import { NombreEmpresa, NombreOrden } from '../../components/vida/Enlaces'

const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' })
const conSigno = (v) => (v > 0 ? `+ ${monto(v)}` : v < 0 ? `− ${monto(-v)}` : monto(0))
const SENTIDOS = [{ value: '-1', label: 'Descuento al fabricante' }, { value: '1', label: 'A favor del fabricante' }]

/* Filtros y tarjetas dinámicas sobre las órdenes con anticipo confirmado (la API las envía todas).
   «Por aprobar» y «Aprobado, por pagar» salen de la bandeja de pendientes que envía la API. */
const FILTROS = [
  { clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes', valor: (o) => o.fabricante },
  { clave: 'modalidad', etiqueta: 'Modalidad', todos: 'Todas las modalidades', valor: (o) => o.modalidad,
    opciones: [{ value: 'A', label: 'Intermediación (A)' }, { value: 'B', label: 'Trading (B)' }] },
  { clave: 'estado_pago', etiqueta: 'Estado del pago', todos: 'Todo estado de pago', valor: (o) => o.estado_pago,
    opciones: Object.values(ESTADO_PAGO).map((e) => ({ value: e, label: e })) },
  { clave: 'etapa', etiqueta: 'Etapa', todos: 'Todas las etapas', valor: (o) => o.etapa },
]
const TEXTO = (o) => [o.codigo, o.fabricante, o.etapa]

/** Pagos y registro económico (JCB, F2-2): solicitud → aprobación (otra persona, nivel «Aprobar») → pago con comprobante. */
export default function PagosFabricante() {
  const p = usePagosFabricante()
  const { lista } = p
  const d = lista.datos
  const [orden, setOrden] = useState(null)
  const [rechazo, setRechazo] = useState(null)

  const pendientes = useMemo(() => [
    ...(d?.solicitudes ?? []).map((s) => ({ ...s, tipo: 'pago' })),
    ...(d?.ajustes ?? []).map((a) => ({ ...a, tipo: 'ajuste' })),
  ], [d])
  const tarjetas = useMemo(() => {
    const porAprobar = new Set(pendientes.filter((x) => x.estado === SOLICITUD_PAGO.SOLICITADO).map((x) => x.orden))
    const aprobadas = (d?.solicitudes ?? []).filter((s) => s.estado === SOLICITUD_PAGO.APROBADO)
    const porPagar = (o) => aprobadas.filter((s) => s.orden === o.id).reduce((t, s) => t + s.monto, 0)
    return [
      { clave: 'por_aprobar', prueba: (o) => porAprobar.has(o.id) },
      { clave: 'por_pagar', prueba: (o) => porPagar(o) > 0, suma: porPagar },
      { clave: 'saldo', prueba: (o) => o.saldo > 0, suma: (o) => o.saldo },
      { clave: 'con_saldo', prueba: (o) => o.saldo > 0 },
      { clave: 'pagado', prueba: (o) => o.pagado > 0, suma: (o) => o.pagado },
    ]
  }, [d, pendientes])
  const f = useFiltrosLista(d?.ordenes, { filtros: FILTROS, tarjetas, texto: TEXTO })
  const listo = Boolean(d)
  const tarjeta = (clave, formato = (v) => v) => ({ valor: listo ? formato(f.conteos[clave]) : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  const columnas = [
    { clave: 'codigo', titulo: 'Orden', render: (o) => <><NombreOrden id={o.id} className="whitespace-nowrap font-bold">{o.codigo}</NombreOrden><div className="text-xs text-texto-suave">{o.etapa}</div></> },
    { clave: 'fabricante', titulo: 'Fabricante', render: (o) => <NombreEmpresa tipo="fabricante" id={o.fabricante_id}>{o.fabricante}</NombreEmpresa> },
    { clave: 'modalidad', titulo: 'Modalidad', render: (o) => <Insignia tono={o.modalidad === 'A' ? 'info' : 'aviso'}>{o.modalidad_nombre}</Insignia> },
    { clave: 'total', titulo: 'A pagar', className: 'whitespace-nowrap text-right', render: (o) => (
      <>{monto(o.total)}{o.ajustes_aprobados !== 0 && <div className="text-xs text-texto-suave">Ajustes {conSigno(o.ajustes_aprobados)}</div>}</>
    ) },
    { clave: 'pagado', titulo: 'Pagado', className: 'whitespace-nowrap text-right', render: (o) => monto(o.pagado) },
    { clave: 'saldo', titulo: 'Saldo', className: 'whitespace-nowrap text-right', render: (o) => <b>{monto(o.saldo)}</b> },
    { clave: 'estado', titulo: 'Estado del pago', render: (o) => <Insignia>{o.estado_pago}</Insignia> },
    { clave: 'accion', titulo: '', className: 'text-right', render: (o) => <Boton tamano="sm" variante="secundario" onClick={() => setOrden(o.id)}>Ver</Boton> },
  ]

  return (
    <div>
      <EncabezadoPagina titulo="Pagos y registro económico"
        descripcion="Cada pago al fabricante se solicita, lo aprueba otra persona con nivel «Aprobar» y después se registra con su comprobante. El saldo es el valor de la mercadería, más o menos los ajustes aprobados, menos lo pagado. Nunca se paga más de lo que el comprador ya pagó."
        acciones={<BotonActualizar alActualizar={lista.recargar} cargando={lista.cargando} />} />
      {lista.error ? <MensajeError mensaje={lista.error} alReintentar={lista.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Por aprobar" icono={BadgeCheck} detalle={listo ? `${pendientes.filter((x) => x.puedo_decidir && x.estado === SOLICITUD_PAGO.SOLICITADO).length} esperan tu aprobación` : null} {...tarjeta('por_aprobar')} />
            <TarjetaIndicador etiqueta="Aprobado, por pagar" icono={CircleDollarSign} detalle="Falta registrar el pago" {...tarjeta('por_pagar', monto)} />
            <TarjetaIndicador etiqueta="Saldo por pagar" icono={HandCoins} detalle={listo ? `${f.conteos.con_saldo} órdenes con saldo` : null} {...tarjeta('saldo', monto)} />
            <TarjetaIndicador etiqueta="Pagado a fabricantes" icono={Wallet} detalle="Órdenes con al menos un pago" {...tarjeta('pagado', monto)} />
          </div>
          {pendientes.length > 0 && (
            <Bandeja pendientes={pendientes} puedeEditar={d.puede_editar} alVer={setOrden}
              alAprobar={(x) => (x.tipo === 'pago' ? p.aprobar(x.id) : p.aprobarAjuste(x.id))} alRechazar={setRechazo} />
          )}
          <BarraFiltros f={f} placeholder="Buscar orden o fabricante" />
          <Tabla columnas={columnas} filas={f.filtrados} cargando={lista.cargando}
            vacio={f.activos ? 'Ninguna orden coincide con los filtros.' : 'Aún no hay órdenes con anticipo confirmado.'} />
        </>
      )}
      {orden && <ModalOrden id={orden} p={p} alCerrar={() => setOrden(null)} alRechazar={setRechazo} />}
      {rechazo && (
        <ModalMotivo titulo={`Rechazar ${rechazo.codigo}`} alCerrar={() => setRechazo(null)}
          descripcion={rechazo.tipo === 'pago' ? `Solicitud de ${monto(rechazo.monto)} (${rechazo.concepto}).` : `Ajuste de ${conSigno(rechazo.monto)} (${rechazo.motivo}).`}
          alConfirmar={async (motivo) => {
            const r = await (rechazo.tipo === 'pago' ? p.rechazar(rechazo.id, motivo) : p.rechazarAjuste(rechazo.id, motivo))
            if (r.ok) rechazo.alHecho?.()
            return r
          }} />
      )}
    </div>
  )
}

/** Lo que espera una decisión o un pago, de todas las órdenes. */
function Bandeja({ pendientes, puedeEditar, alVer, alAprobar, alRechazar }) {
  return (
    <section className="mb-4 rounded-tarjeta border border-borde bg-superficie" aria-label="Pendientes">
      <h2 className="border-b border-borde px-3 py-2 text-sm font-semibold">Pendientes de aprobar o pagar</h2>
      <ul className="divide-y divide-borde text-sm">
        {pendientes.map((x) => (
          <li key={`${x.tipo}-${x.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
            <div className="min-w-0 flex-1">
              <b>{x.codigo}</b> · {x.tipo === 'pago' ? `Pago: ${x.concepto.toLowerCase()}` : `Ajuste: ${x.motivo.toLowerCase()}`} · {x.codigo_orden} · {x.fabricante}
              <div className="text-xs text-texto-suave">Solicitó {x.solicitado_por ?? '—'} el {fecha(x.fecha)}{x.propia ? ' (tú: otra persona debe aprobarlo)' : ''}</div>
            </div>
            <span className="cifra whitespace-nowrap font-semibold">{x.tipo === 'pago' ? monto(x.monto) : conSigno(x.monto)}</span>
            <Insignia>{x.estado}</Insignia>
            <div className="flex gap-1">
              {x.puedo_decidir && x.estado === SOLICITUD_PAGO.SOLICITADO && <Boton tamano="sm" onClick={() => alAprobar(x)}>Aprobar</Boton>}
              {x.puedo_decidir && <Boton tamano="sm" variante="fantasma" onClick={() => alRechazar(x)}>Rechazar</Boton>}
              <Boton tamano="sm" variante="secundario" onClick={() => alVer(x.orden)}>
                {x.estado === SOLICITUD_PAGO.APROBADO && puedeEditar ? 'Registrar pago' : 'Ver orden'}
              </Boton>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ModalOrden({ id, p, alCerrar, alRechazar }) {
  const [d, setD] = useState(null)
  const [pestana, setPestana] = useState('pagos')
  const { detalle } = p
  const cargar = useCallback(() => detalle(id).then((r) => r && setD(r)), [detalle, id])
  useEffect(() => { cargar() }, [cargar])

  // Toda acción recarga el detalle (la lista la recarga useOperacion).
  const tras = (accion) => async (...args) => {
    const r = await accion(...args)
    if (r.ok) await cargar()
    return r
  }
  const rechazar = (x, tipo) => alRechazar({ ...x, tipo, alHecho: cargar })

  return (
    <Modal abierto ancho="max-w-3xl" titulo={`Pagos al fabricante · ${d?.codigo ?? ''}`} alCerrar={alCerrar}
      pie={<Boton onClick={alCerrar}>Cerrar</Boton>}>
      {!d ? <Cargando /> : (
        <div className="flex flex-col gap-4">
          <div className="text-sm">{d.fabricante} · {d.modalidad_nombre} · {d.etapa}</div>
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <Dato titulo="Valor de la mercadería" valor={monto(d.valor)} />
            <Dato titulo="Ajustes aprobados" valor={conSigno(d.ajustes_aprobados)} />
            <Dato titulo="Total a pagar" valor={monto(d.total)} />
            <Dato titulo="Pagado" valor={monto(d.pagado)} />
            <Dato titulo="Saldo" valor={monto(d.saldo)} fuerte />
            <Dato titulo="Aún se puede solicitar" valor={monto(d.disponible)} detalle={d.comprometido > 0 ? `${monto(d.comprometido)} ya solicitados` : null} />
            <Dato titulo="Pagado por el comprador" valor={monto(d.cobrado)} detalle="Tope de lo que se paga al fabricante" />
          </dl>
          <CuentaBancaria cuenta={d.cuenta} />
          {d.motivo_no_pagable && <p className="rounded-control bg-aviso-fondo p-2 text-sm text-aviso">{d.motivo_no_pagable}</p>}
          {d.cancelada && <p className="rounded-control bg-superficie-alt p-2 text-sm">La orden está cancelada: no admite solicitudes, ajustes ni pagos nuevos.</p>}
          <Pestanas activa={pestana} alCambiar={setPestana} opciones={[
            { clave: 'pagos', etiqueta: `Solicitudes y pagos (${d.solicitudes.length})` },
            { clave: 'ajustes', etiqueta: `Ajustes (${d.ajustes.length})` },
            { clave: 'documentos', etiqueta: 'Documentos' },
          ]} />
          {pestana === 'pagos' && (
            <SeccionPagos d={d} alSolicitar={tras((v) => p.solicitar(id, v))} alAprobar={tras(p.aprobar)} alPagar={tras(p.pagar)}
              alRechazar={(s) => rechazar(s, 'pago')} alVerComprobante={p.verComprobante} />
          )}
          {pestana === 'ajustes' && (
            <SeccionAjustes d={d} alProponer={tras((v) => p.proponerAjuste(id, v))} alAprobar={tras(p.aprobarAjuste)} alRechazar={(a) => rechazar(a, 'ajuste')} />
          )}
          {pestana === 'documentos' && (
            <div className="rounded-control bg-superficie-alt p-3 text-sm">
              <b>Documentos exigidos en esta modalidad</b>
              <ul className="mt-1 list-disc pl-5">{d.documentos.map((x) => <li key={x}>{x}</li>)}</ul>
              {d.modalidad === 'B' && <p className="mt-2 text-texto-suave">Las facturas de la modalidad B se registran en «Compras y trading».</p>}
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}

function Dato({ titulo, valor, detalle, fuerte }) {
  return (
    <div>
      <dt className="text-xs text-texto-suave">{titulo}</dt>
      <dd className={`cifra ${fuerte ? 'text-base font-semibold' : 'font-medium'}`}>{valor}</dd>
      {detalle && <dd className="text-xs text-texto-suave">{detalle}</dd>}
    </div>
  )
}

function SeccionPagos({ d, alSolicitar, alAprobar, alPagar, alRechazar, alVerComprobante }) {
  const [pagando, setPagando] = useState(null)
  const abierta = !d.cancelada && d.puede_editar
  return (
    <div className="flex flex-col gap-4">
      {!d.solicitudes.length ? <p className="text-sm text-texto-suave">Aún no hay solicitudes de pago.</p> : (
        <ul className="flex flex-col divide-y divide-borde text-sm">
          {d.solicitudes.map((s) => (
            <li key={s.id} className="py-2">
              <div className="flex flex-wrap items-center gap-2">
                <b>{s.codigo}</b><span>{s.concepto}</span><span className="cifra font-semibold">{monto(s.monto)}</span><Insignia>{s.estado}</Insignia>
                <div className="ml-auto flex gap-1">
                  {s.puedo_decidir && s.estado === SOLICITUD_PAGO.SOLICITADO && <Boton tamano="sm" onClick={() => alAprobar(s.id)}>Aprobar</Boton>}
                  {s.puedo_decidir && <Boton tamano="sm" variante="fantasma" onClick={() => alRechazar(s)}>Rechazar</Boton>}
                  {s.estado === SOLICITUD_PAGO.APROBADO && abierta && pagando !== s.id && <Boton tamano="sm" onClick={() => setPagando(s.id)}>Registrar pago</Boton>}
                </div>
              </div>
              <div className="text-xs text-texto-suave">
                Solicitó {s.solicitado_por ?? '—'} el {fecha(s.fecha)}{s.propia ? ' (tú: otra persona debe aprobarla)' : ''}
                {s.decidido_por && ` · ${s.estado === SOLICITUD_PAGO.RECHAZADO ? 'Rechazó' : 'Aprobó'} ${s.decidido_por}`}
                {s.motivo_rechazo && ` · ${s.motivo_rechazo}`}{s.nota && ` · Nota: ${s.nota}`}
              </div>
              {pagando === s.id && (
                <FormPago s={s} alCancelar={() => setPagando(null)}
                  alPagar={async (v) => { const r = await alPagar(s.id, v); if (r.ok) setPagando(null); return r }} />
              )}
            </li>
          ))}
        </ul>
      )}
      <section>
        <h3 className="mb-2 text-sm font-semibold">Pagos registrados</h3>
        {!d.pagos.length ? <p className="text-sm text-texto-suave">Aún no hay pagos.</p> : (
          <ul className="flex flex-col divide-y divide-borde text-sm">
            {d.pagos.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-2 py-2">
                <div><b className="cifra">{monto(x.monto)}</b> · {x.concepto}<div className="text-xs text-texto-suave">{fecha(x.fecha)} · {x.referencia}</div></div>
                {x.comprobante && <Boton tamano="sm" variante="fantasma" icono={Paperclip} onClick={() => alVerComprobante(x.id, x.comprobante_nombre)}>Comprobante</Boton>}
              </li>
            ))}
          </ul>
        )}
      </section>
      {abierta && d.disponible > 0 && <FormSolicitud key={d.disponible} d={d} alSolicitar={alSolicitar} />}
      {!d.cancelada && d.saldo <= 0 && <p className="rounded-control bg-exito-fondo p-2 text-sm text-exito">Lo que se le debe al fabricante está pagado por completo.</p>}
    </div>
  )
}

function FormSolicitud({ d, alSolicitar }) {
  const [v, setV] = useState(() => ({ concepto: d.pagado > 0 || d.comprometido > 0 ? d.conceptos[1] : d.conceptos[0], monto: d.disponible, nota: '' }))
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  const cambiar = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }))
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await alSolicitar(v)
    setEnviando(false)
    setErrores(r.errores)
  }
  return (
    <form onSubmit={enviar} className="grid gap-3 rounded-control border border-borde p-3 sm:grid-cols-2">
      <h3 className="text-sm font-semibold sm:col-span-2">Solicitar un pago</h3>
      <Campo etiqueta="Concepto" opciones={d.conceptos} value={v.concepto} onChange={cambiar('concepto')} error={errores.concepto} />
      <Campo etiqueta="Importe (US$)" type="number" min="0.01" step="0.01" max={d.disponible} required value={v.monto} onChange={cambiar('monto')} error={errores.monto}
        ayuda={`Hasta ${monto(d.disponible)}`} />
      <Campo className="sm:col-span-2" etiqueta="Nota para quien aprueba (opcional)" maxLength={300} value={v.nota} onChange={cambiar('nota')} error={errores.nota} />
      <div className="sm:col-span-2"><Boton type="submit" cargando={enviando}>Enviar a aprobación</Boton></div>
    </form>
  )
}

function FormPago({ s, alPagar, alCancelar }) {
  const [v, setV] = useState({ fecha: hoy(), referencia: '', comprobante: null })
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await alPagar(v)
    setEnviando(false)
    setErrores(r.errores)
  }
  return (
    <form onSubmit={enviar} className="mt-2 grid gap-3 rounded-control bg-superficie-alt p-3 sm:grid-cols-2">
      <p className="text-sm sm:col-span-2">Pago de <b>{monto(s.monto)}</b> ({s.concepto}, {s.codigo}).</p>
      <Campo etiqueta="Fecha del pago" type="date" max={hoy()} required value={v.fecha} onChange={(e) => setV((x) => ({ ...x, fecha: e.target.value }))} error={errores.fecha} />
      <Campo etiqueta="Comprobante u operación" required maxLength={120} placeholder="Ej.: transferencia BCP n.º" value={v.referencia}
        onChange={(e) => setV((x) => ({ ...x, referencia: e.target.value }))} error={errores.referencia} />
      <Campo className="sm:col-span-2" etiqueta="Archivo del comprobante (opcional)" type="file" accept="application/pdf,image/jpeg,image/png,image/webp"
        onChange={(e) => setV((x) => ({ ...x, comprobante: e.target.files?.[0] ?? null }))} error={errores.comprobante ?? errores.solicitud} ayuda={AYUDA_ARCHIVO.documento} />
      <div className="flex gap-2 sm:col-span-2"><Boton type="submit" cargando={enviando}>Registrar pago</Boton><Boton variante="secundario" onClick={alCancelar}>Cancelar</Boton></div>
    </form>
  )
}

function SeccionAjustes({ d, alProponer, alAprobar, alRechazar }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-texto-suave">Un ajuste suma al fabricante (a su favor) o le descuenta (por diferencias, calidad, devoluciones o penalidades). Cuenta en el saldo solo cuando se aprueba.</p>
      {!d.ajustes.length ? <p className="text-sm text-texto-suave">Esta orden no tiene ajustes.</p> : (
        <ul className="flex flex-col divide-y divide-borde text-sm">
          {d.ajustes.map((a) => (
            <li key={a.id} className="py-2">
              <div className="flex flex-wrap items-center gap-2">
                <b>{a.codigo}</b><span>{a.motivo}</span><span className="cifra font-semibold">{conSigno(a.monto)}</span><Insignia>{a.estado}</Insignia>
                {a.caso && <span className="text-xs text-texto-suave">Reclamo {a.caso}</span>}
                <div className="ml-auto flex gap-1">
                  {a.puedo_decidir && <Boton tamano="sm" onClick={() => alAprobar(a.id)}>Aprobar</Boton>}
                  {a.puedo_decidir && <Boton tamano="sm" variante="fantasma" onClick={() => alRechazar(a)}>Rechazar</Boton>}
                </div>
              </div>
              <div className="text-xs text-texto-suave">
                {a.detalle} · Propuso {a.solicitado_por ?? '—'} el {fecha(a.fecha)}{a.propia ? ' (tú)' : ''}
                {a.decidido_por && ` · ${a.estado === AJUSTE.RECHAZADO ? 'Rechazó' : 'Aprobó'} ${a.decidido_por}`}{a.motivo_rechazo && ` · ${a.motivo_rechazo}`}
              </div>
            </li>
          ))}
        </ul>
      )}
      {!d.cancelada && d.puede_editar && <FormAjuste d={d} alProponer={alProponer} />}
    </div>
  )
}

function FormAjuste({ d, alProponer }) {
  const vacio = { sentido: '-1', importe: '', motivo: d.motivos[0], detalle: '', caso_id: '' }
  const [v, setV] = useState(vacio)
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  const cambiar = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }))
  const casos = [{ value: '', label: 'Ninguno' }, ...d.casos.map((c) => ({ value: String(c.id), label: `${c.codigo} · ${c.tipo} (${c.estado})` }))]
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await alProponer({ monto: Number(v.sentido) * Number(v.importe), motivo: v.motivo, detalle: v.detalle, caso_id: v.caso_id || null })
    setEnviando(false)
    setErrores(r.errores)
    if (r.ok) setV(vacio)
  }
  return (
    <form onSubmit={enviar} className="grid gap-3 rounded-control border border-borde p-3 sm:grid-cols-2">
      <h3 className="text-sm font-semibold sm:col-span-2">Proponer un ajuste</h3>
      <Campo etiqueta="Tipo de ajuste" opciones={SENTIDOS} value={v.sentido} onChange={cambiar('sentido')} />
      <Campo etiqueta="Importe (US$)" type="number" min="0.01" step="0.01" required value={v.importe} onChange={cambiar('importe')} error={errores.monto} />
      <Campo etiqueta="Motivo" opciones={d.motivos} value={v.motivo} onChange={cambiar('motivo')} error={errores.motivo} />
      <Campo etiqueta="Reclamo relacionado (opcional)" opciones={casos} value={v.caso_id} onChange={cambiar('caso_id')} error={errores.caso_id} />
      <Campo className="sm:col-span-2" como="textarea" rows={2} etiqueta="Detalle" required maxLength={500} value={v.detalle} onChange={cambiar('detalle')} error={errores.detalle}
        ayuda="Lo verá el fabricante si se aprueba." />
      <div className="sm:col-span-2"><Boton type="submit" cargando={enviando}>Enviar a aprobación</Boton></div>
    </form>
  )
}
