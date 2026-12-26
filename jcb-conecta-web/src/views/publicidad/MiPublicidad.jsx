import { CalendarCheck, Clock, Megaphone, Paperclip, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import Campo from '../../components/common/Campo'
import Cargando from '../../components/common/Cargando'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Tabla from '../../components/common/Tabla'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import { CampoMoneda, DatosTransferencia, ResumenPago } from '../../components/cobros/FormularioPago'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { useMiPublicidad } from '../../hooks/usePublicidad'
import { PUBLICIDAD } from '../../utils/estados'
import { erroresCampos, mensajeError } from '../../utils/errores'
import { fecha, fechaHora, hoy, monto, montoCobro } from '../../utils/formato'

const FILTROS = [
  { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (c) => c.estado, opciones: Object.values(PUBLICIDAD).map((e) => ({ value: e, label: e })) },
  { clave: 'espacio', etiqueta: 'Espacio', todos: 'Todos los espacios', valor: (c) => c.espacio },
]
const TARJETAS = [
  { clave: 'activas', prueba: (c) => c.estado === PUBLICIDAD.ACTIVO },
  { clave: 'programadas', prueba: (c) => c.estado === PUBLICIDAD.APROBADO },
  { clave: 'solicitadas', prueba: (c) => c.estado === PUBLICIDAD.SOLICITADO },
  { clave: 'terminadas', prueba: (c) => [PUBLICIDAD.VENCIDO, PUBLICIDAD.RECHAZADO, PUBLICIDAD.CANCELADO].includes(c.estado) },
]
const TEXTO = (c) => [c.codigo, c.espacio, c.categoria]

/** Fecha AAAA-MM-DD a n días de hoy (zona de Lima). */
const enDias = (n) => enDiasDesde(hoy(), n)

function ModalContratar({ espacio, datos, alCalcular, alSolicitar, alCerrar }) {
  const [d, setD] = useState({ categoria_id: datos.categorias[0]?.id ?? '', desde: hoy(), dias: datos.dias[0], moneda: 'USD', referencia: '', fecha_pago: hoy(), comprobante: null })
  const [calculo, setCalculo] = useState(null)
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const cambiar = (k, v) => setD((x) => ({ ...x, [k]: v }))
  const porCategoria = espacio.ubicacion === 'categoria'

  useEffect(() => {
    let vigente = true
    setCalculo(null)
    alCalcular({ espacio_id: espacio.id, dias: d.dias, moneda: d.moneda }).then((r) => vigente && setCalculo(r)).catch((e) => vigente && setMensaje(mensajeError(e)))
    return () => { vigente = false }
  }, [espacio.id, d.dias, d.moneda, alCalcular])

  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true); setErrores({}); setMensaje(null)
    try { await alSolicitar({ ...d, espacio_id: espacio.id, categoria_id: porCategoria ? d.categoria_id : null }); alCerrar() } catch (x) { setErrores(erroresCampos(x)); setMensaje(mensajeError(x)) } finally { setEnviando(false) }
  }

  return (
    <Modal abierto titulo={`Contratar «${espacio.nombre}»`} alCerrar={alCerrar} ancho="max-w-2xl"
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-publicidad" cargando={enviando} disabled={!calculo}>Enviar solicitud</Boton></>}>
      <form id="form-publicidad" onSubmit={enviar} className="flex flex-col gap-3">
        <p className="text-sm text-texto-suave">{espacio.descripcion}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {porCategoria && <Campo className="sm:col-span-2" etiqueta="Categoría" opciones={datos.categorias.map((c) => ({ value: c.id, label: c.nombre }))} value={d.categoria_id}
            onChange={(e) => cambiar('categoria_id', Number(e.target.value))} error={errores.categoria_id} ayuda="Solo las categorías donde tienes productos publicados." />}
          <Campo etiqueta="Desde" type="date" required min={hoy()} max={enDias(datos.dias_adelante)} value={d.desde} onChange={(e) => cambiar('desde', e.target.value)} error={errores.desde} />
          <Campo etiqueta="Días" opciones={datos.dias.map((n) => ({ value: n, label: `${n} días` }))} value={d.dias} onChange={(e) => cambiar('dias', Number(e.target.value))} error={errores.dias}
            ayuda={`Hasta el ${fecha(enDiasDesde(d.desde, d.dias - 1))}.`} />
          <CampoMoneda valor={d.moneda} tipoCambio={datos.tipo_cambio} alCambiar={(v) => cambiar('moneda', v)} />
        </div>
        <ResumenPago calculo={calculo} detalle={`${d.dias} días × ${monto(espacio.precio_dia)}`} />
        <DatosTransferencia instrucciones={datos.pago} datos={d} errores={errores} alCambiar={cambiar} />
        {errores.espacio_id && <p className="text-sm text-peligro" role="alert">{errores.espacio_id}</p>}
        {mensaje && !errores.espacio_id && <p className="text-sm text-peligro" role="alert">{mensaje}</p>}
      </form>
    </Modal>
  )
}

/** Suma días a una fecha AAAA-MM-DD. */
function enDiasDesde(desde, n) {
  if (!desde) return null
  const d = new Date(`${desde}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export default function MiPublicidad() {
  const r = useMiPublicidad()
  const [contratando, setContratando] = useState(null)
  const [cancelando, setCancelando] = useState(null)
  const f = useFiltrosLista(r.datos?.contrataciones, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: r.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })
  const d = r.datos
  const sinProductos = d && d.categorias.length === 0

  const columnas = [
    { clave: 'espacio', titulo: 'Espacio', render: (c) => <><div className="font-medium">{c.espacio}</div><div className="text-xs text-texto-suave">{c.codigo}{c.categoria && ` · ${c.categoria}`} · {fechaHora(c.fecha)}</div></> },
    { clave: 'fechas', titulo: 'Fechas', render: (c) => <>{fecha(c.desde)} – {fecha(c.hasta)}<div className="text-xs text-texto-suave">{c.dias} días</div></> },
    { clave: 'pago', titulo: 'Pago', render: (c) => (c.cobro ? <>{montoCobro(c.cobro)}<div className="text-xs text-texto-suave">{c.cobro.estado}</div></> : '—') },
    { clave: 'estado', titulo: 'Estado', render: (c) => <><Insignia>{c.estado}</Insignia>{c.nota && c.estado === PUBLICIDAD.RECHAZADO && <div className="text-xs text-texto-suave">{c.nota}</div>}</> },
    {
      clave: 'acciones', titulo: '', className: 'text-right', render: (c) => (
        <div className="flex justify-end gap-2">
          {c.cobro?.comprobante && <Boton tamano="sm" variante="fantasma" icono={Paperclip} onClick={() => r.verVoucher(c.cobro)}>Voucher</Boton>}
          {c.estado === PUBLICIDAD.SOLICITADO && <Boton tamano="sm" variante="secundario" onClick={() => setCancelando(c)}>Cancelar</Boton>}
        </div>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina titulo="Mi publicidad" descripcion="Destaca tu marca ante los compradores. Se muestra con la etiqueta «Publicidad» y JCB la activa al verificar tu pago." />
      {r.error && <MensajeError mensaje={r.error} alReintentar={r.recargar} />}
      {!d ? <Cargando /> : (
        <>
          {!d.aprobado && <p className="rounded-control bg-aviso-fondo p-3 text-sm text-aviso">Podrás contratar publicidad cuando JCB apruebe tu empresa.</p>}
          {d.aprobado && sinProductos && <p className="rounded-control bg-aviso-fondo p-3 text-sm text-aviso">Necesitas al menos un producto publicado para contratar publicidad.</p>}
          <div className="grid gap-4 md:grid-cols-3">
            {d.espacios.map((e) => (
              <div key={e.id} className="flex flex-col gap-2 rounded-tarjeta border border-borde bg-superficie p-4">
                <b>{e.nombre}</b>
                <p className="text-sm text-texto-suave">{e.descripcion}</p>
                <div className="text-lg font-semibold">{monto(e.precio_dia)} <span className="text-sm font-normal text-texto-suave">por día</span></div>
                <p className="text-xs text-texto-suave">{e.ubicacion === 'categoria' ? '1 marca por categoría' : `${e.cupos} marcas a la vez · ${e.ocupados_hoy} ${e.ocupados_hoy === 1 ? 'ocupada' : 'ocupadas'} hoy`}</p>
                <Boton className="mt-auto" variante="secundario" disabled={!d.aprobado || sinProductos} onClick={() => setContratando(e)}>Contratar</Boton>
              </div>
            ))}
          </div>
          <Tarjeta titulo="Mis contrataciones">
            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <TarjetaIndicador etiqueta="Activas" icono={Megaphone} detalle="Se muestran hoy" {...tarjeta('activas')} />
              <TarjetaIndicador etiqueta="Programadas" icono={CalendarCheck} detalle="Empiezan después" {...tarjeta('programadas')} />
              <TarjetaIndicador etiqueta="Por verificar" icono={Clock} detalle="JCB revisa el pago" {...tarjeta('solicitadas')} />
              <TarjetaIndicador etiqueta="Terminadas" icono={XCircle} detalle="Vencidas, rechazadas o canceladas" {...tarjeta('terminadas')} />
            </div>
            <BarraFiltros f={f} placeholder="Buscar código, espacio o categoría" />
            <Tabla columnas={columnas} filas={f.filtrados} cargando={r.cargando}
              vacio={f.activos ? 'Ninguna contratación coincide con los filtros.' : 'Todavía no contrataste publicidad.'} />
          </Tarjeta>
        </>
      )}
      {contratando && <ModalContratar espacio={contratando} datos={d} alCalcular={r.calcular} alSolicitar={r.solicitar} alCerrar={() => setContratando(null)} />}
      <ConfirmarAccion abierto={Boolean(cancelando)} titulo="Cancelar la solicitud" peligro textoConfirmar="Cancelar solicitud"
        mensaje={`Se cancela ${cancelando?.codigo} y su pago queda anulado.`}
        alConfirmar={async () => { if (await r.cancelar(cancelando.id)) setCancelando(null) }} alCerrar={() => setCancelando(null)} />
    </div>
  )
}
