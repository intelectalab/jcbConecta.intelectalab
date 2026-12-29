import { ArrowLeft, Check, CheckCircle2, Clock, Info, Link2, ShieldCheck, TriangleAlert, Wallet } from 'lucide-react'
import { useState } from 'react'
import ModalVincular from '../../components/anticipos/ModalVincular'
import { Comprobante, PasosPago } from '../../components/anticipos/Pago'
import SaldosPorConfirmar from '../../components/anticipos/SaldosPorConfirmar'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import { Esqueleto } from '../../components/common/Cargando'
import EstadoVacio from '../../components/common/EstadoVacio'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Paginacion from '../../components/common/Paginacion'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import { ModalTexto } from '../../components/ordenes/ModalesOrden'
import { NombreEmpresa, NombreOrden, NombreProducto } from '../../components/vida/Enlaces'
import ImagenProducto from '../../components/vida/ImagenProducto'
import Nota from '../../components/vida/Nota'
import useAbrir from '../../hooks/useAbrir'
import { useAdvanceControl } from '../../hooks/useAnticipos'
import { celebrar } from '../../utils/celebrar'
import { ANTICIPO } from '../../utils/estados'
import { fecha, mes, monto } from '../../utils/formato'

const MENSAJES = {
  verificar: 'Confirma que revisaste el pago en el banco y coincide con el comprobante. Después lo confirma otra persona con nivel «Aprobar».',
  habilitar: 'El dinero está verificado. El anticipo queda comprometido con la orden y se avisa al fabricante que puede producir.',
  confirmar: 'Confirma que el dinero se recibió. El anticipo queda disponible para vincularlo a una orden.',
  reembolsar: 'El anticipo se marcará como reembolsado al comprador. Esta acción no se puede deshacer.',
  cerrar_aplicado: 'El anticipo aplicado se cerrará.',
  cerrar_reembolsado: 'El anticipo reembolsado se cerrará.',
}

/* Filtros y tarjetas dinámicas: la API los aplica sobre todos los anticipos y suma los montos con las reglas de sus indicadores. */
const LISTA = {
  filtros: [
    { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados' },
    { clave: 'comprador', etiqueta: 'Comprador', todos: 'Todos los compradores' },
    { clave: 'orden', etiqueta: 'Orden', todos: 'Con y sin orden',
      opciones: [{ value: 'sin', label: 'Sin orden vinculada' }, { value: 'con', label: 'Vinculados a una orden' }] },
    { clave: 'mes', etiqueta: 'Mes de pago', todos: 'Todos los meses', rotulo: mes, alReves: true },
  ],
  tarjetas: ['por_verificar', 'por_verificar_n', 'disponibles', 'comprometidos', 'aplicados'],
}

/** ADVANCE CONTROL (JCB): verificación, confirmación, vínculo con la orden, reembolso y cierre de anticipos. */
export default function AdvanceControl() {
  const [elegido, setElegido] = useState(null)
  const a = useAdvanceControl(LISTA, elegido)
  useAbrir(setElegido)
  const [vinculando, setVinculando] = useState(null)
  const [confirmando, setConfirmando] = useState(null) // { anticipo, accion, etiqueta }
  const [observando, setObservando] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const d = a.lista.datos
  // Los estados van en el orden del proceso.
  const f = { ...a.lista.f, filtros: a.lista.f.filtros.map((x) => (x.clave === 'estado' ? { ...x, opciones: (d?.estados ?? []).map((e) => ({ value: e, label: e })) } : x)) }
  const tarjeta = (clave) => ({ valor: d ? monto(f.conteos[clave]) : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  const alAccion = (anticipo, accion, etiqueta) => {
    if (accion === 'vincular') setVinculando(anticipo)
    else if (accion === 'observar') setObservando(anticipo)
    else setConfirmando({ anticipo, accion, etiqueta })
  }
  const x = d && (d.anticipos.find((y) => y.id === elegido) ?? (d.elegida?.id === elegido ? d.elegida : null))
  // En pantallas anchas siempre hay un pago a la vista; en el celular, primero la lista.
  const visto = x || d?.anticipos.find((y) => [ANTICIPO.PENDIENTE, ANTICIPO.EN_VERIFICACION].includes(y.estado)) || d?.anticipos[0]
  const confirmar = async () => {
    setEnviando(true)
    const ok = await a.accion(confirmando.anticipo.id, confirmando.accion)
    if (ok && confirmando.accion === 'habilitar') celebrar()
    setEnviando(false)
    setConfirmando(null)
  }

  return (
    <div>
      <EncabezadoPagina titulo="ADVANCE CONTROL" descripcion="Ninguna orden se produce hasta que JCB comprueba el dinero y la habilita. Finanzas verifica el pago y otra persona, con nivel «Aprobar», lo habilita."
        acciones={<BotonActualizar alActualizar={a.lista.recargar} cargando={a.lista.cargando} />} />
      {a.lista.error ? <MensajeError mensaje={a.lista.error} alReintentar={a.lista.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Por verificar" icono={Clock} detalle={d ? `${f.conteos.por_verificar_n} anticipos sin confirmar` : 'Pendiente y En verificación'} {...tarjeta('por_verificar')} />
            <TarjetaIndicador etiqueta="Disponibles" icono={Wallet} detalle="Confirmados sin orden" {...tarjeta('disponibles')} />
            <TarjetaIndicador etiqueta="Comprometidos" icono={Link2} detalle="Vinculados a una orden" {...tarjeta('comprometidos')} />
            <TarjetaIndicador etiqueta="Aplicados" icono={CheckCircle2} detalle="Órdenes entregadas" {...tarjeta('aplicados')} />
          </div>
          <SaldosPorConfirmar saldos={d?.saldos_por_confirmar} alResolver={a.resolverSaldo} />
          <BarraFiltros f={f} placeholder="Buscar anticipo, comprador, referencia u orden" />
          {!d ? <Esqueleto /> : (
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <div className={x ? 'max-lg:hidden' : ''}>
                {!d.anticipos.length ? <EstadoVacio mensaje={f.activos ? 'Ningún anticipo coincide con los filtros.' : 'Aún no hay anticipos registrados.'} /> : (
                  <ul className={`flex flex-col gap-2 ${a.lista.cargando ? 'opacity-70' : ''}`}>
                    {d.anticipos.map((y, i) => (
                      <li key={y.id} className="entra" style={{ '--i': i }}>
                        <button type="button" onClick={() => setElegido(y.id)} aria-pressed={y.id === visto?.id}
                          className={`flex w-full items-center gap-3 rounded-tarjeta border p-3 text-left text-sm transition hover:border-acento ${y.id === visto?.id ? 'border-acento bg-acento/10' : 'border-borde bg-superficie'}`}>
                          <ImagenProducto src={y.imagen} nombre={y.producto} className="size-11 shrink-0 rounded-control" />
                          <span className="min-w-0 flex-1"><b className="cifra block">{monto(y.monto)}</b><span className="block truncate text-xs text-texto-suave">{y.codigo} · {y.orden ?? y.orden_sugerida ?? 'sin orden'} · {y.comprador}</span></span>
                          <Insignia>{y.estado}</Insignia>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <Paginacion paginacion={a.lista.paginacion} alCambiar={a.lista.irAPagina} />
              </div>
              {visto && <Revision key={visto.id} className={x ? '' : 'max-lg:hidden'} x={visto} alVolver={() => setElegido(null)} alAccion={alAccion} alComprobante={a.verComprobante} />}
            </div>
          )}
        </>
      )}
      <ModalVincular anticipo={vinculando} alVincular={a.accion} alCerrar={() => setVinculando(null)} />
      <ModalTexto abierto={Boolean(observando)} titulo={`Pedir corrección de ${observando?.codigo ?? ''}`} etiqueta="Qué debe corregir el comprador" maximo={300} textoBoton="Enviar al comprador"
        ayuda="El anticipo queda «Observado» y el comprador lo registra de nuevo con el dato corregido." alEnviar={(motivo) => a.observar(observando.id, motivo)} alCerrar={() => setObservando(null)} />
      <ConfirmarAccion abierto={Boolean(confirmando)} titulo={confirmando ? `${confirmando.etiqueta} ${confirmando.anticipo.codigo}` : ''} mensaje={confirmando ? MENSAJES[confirmando.accion] : ''}
        textoConfirmar={confirmando?.etiqueta} peligro={confirmando?.accion === 'reembolsar'} cargando={enviando} alConfirmar={confirmar} alCerrar={() => setConfirmando(null)} />
    </div>
  )
}

const PRINCIPALES = ['verificar', 'habilitar', 'vincular']

/** El pago elegido: comprobante, revisiones, pasos y lo que puede hacer esta persona. */
function Revision({ x, className, alVolver, alAccion, alComprobante }) {
  const orden = x.orden ?? x.orden_sugerida
  const dif = x.acordado === null ? 0 : x.monto - x.acordado
  const corto = dif < -0.005
  const pendiente = x.estado === ANTICIPO.PENDIENTE
  const enRevision = x.estado === ANTICIPO.EN_VERIFICACION
  const abierto = pendiente || enRevision || x.estado === ANTICIPO.CONFIRMADO
  const revisiones = [
    x.acordado === null ? [null, 'Llegó sin orden: compáralo al vincularlo']
      : Math.abs(dif) < 0.01 ? [true, `Coincide con el anticipo acordado (${monto(x.acordado)})`] : [!corto, `${monto(Math.abs(dif))} ${corto ? 'menos' : 'más'} que el anticipo acordado (${monto(x.acordado)})`],
    // La API rechaza un número repetido al registrar el pago (E56).
    [true, 'El número de operación no se repite'],
    [!pendiente, pendiente ? 'Falta confirmar que el dinero está en la cuenta' : `${x.verificado_por ?? 'JCB'} comprobó que el dinero está en la cuenta`],
  ]
  const acciones = Object.entries(x.acciones)
  const espera = pendiente && !x.acciones.verificar ? 'Primero Finanzas comprueba que el dinero llegó.'
    : enRevision && !x.acciones.confirmar && !x.acciones.habilitar ? 'El dinero está verificado. Ahora lo habilita otra persona con nivel «Aprobar».'
      : x.estado === ANTICIPO.CONFIRMADO && !x.acciones.vincular ? 'Falta vincularlo a una orden: lo hace quien tiene nivel «Aprobar».' : null
  return (
    <section className={`entra min-w-0 rounded-tarjeta border border-borde bg-superficie p-4 sm:p-5 ${className}`} aria-label={`Revisión de ${x.codigo}`}>
      <Boton className="mb-3 lg:hidden" variante="secundario" tamano="sm" icono={ArrowLeft} onClick={alVolver}>Volver a los pagos</Boton>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="titular-pagina text-xl">{monto(x.monto)}</h2>
          <p className="text-sm text-texto-suave">{x.codigo}{orden && <> · <NombreOrden id={x.orden_id ?? x.orden_sugerida_id}>{orden}</NombreOrden>{!x.orden && ' (indicada por el comprador)'}</>}{x.producto && <> · <NombreProducto id={x.producto_id}>{x.producto}</NombreProducto></>}</p>
          <p className="text-sm text-texto-suave"><NombreEmpresa tipo="comprador" id={x.comprador_id}>{x.comprador}</NombreEmpresa></p>
        </div>
        <Insignia>{x.estado}</Insignia>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <Comprobante anticipo={x} alAbrir={alComprobante} />
          <dl className="grid grid-cols-2 gap-y-1 text-sm"><dt className="text-texto-suave">Operación</dt><dd className="break-all text-right font-medium">{x.referencia}</dd><dt className="text-texto-suave">Fecha del pago</dt><dd className="text-right font-medium">{fecha(x.fecha_pago)}</dd></dl>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {abierto && (
            <ul className="flex flex-col gap-3 text-sm">
              {revisiones.map(([bien, t]) => <li key={t} className="flex items-start gap-2">{bien ? <Check className="mt-0.5 size-5 shrink-0 text-exito" aria-hidden /> : bien === null ? <Info className="mt-0.5 size-5 shrink-0 text-info" aria-hidden /> : <TriangleAlert className="mt-0.5 size-5 shrink-0 text-aviso" aria-hidden />}<span><span className="sr-only">{bien ? 'Correcto: ' : bien === null ? 'Dato: ' : 'Por revisar: '}</span>{t}</span></li>)}
            </ul>
          )}
          <PasosPago estado={x.estado} />
          {enRevision && corto && <Nota>No alcanza para habilitar la orden: faltan {monto(-dif)}. Pide al comprador que lo corrija.</Nota>}
          {espera && <Nota tono="info" icono={Info}>{espera}</Nota>}
          {x.estado === ANTICIPO.OBSERVADO && <Nota tono="peligro">Esperas al comprador: {x.motivo_observacion}</Nota>}
          {x.estado === ANTICIPO.COMPROMETIDO && <Nota tono="exito" icono={ShieldCheck}>La orden está habilitada y el fabricante puede producir.</Nota>}
          {acciones.length > 0 && (
            <div className="flex flex-col gap-2">
              {acciones.map(([clave, etiqueta]) => (
                <Boton key={clave} variante={clave === 'habilitar' ? 'acento' : PRINCIPALES.includes(clave) || (clave === 'confirmar' && !x.acciones.habilitar) ? 'primario' : 'secundario'} icono={clave === 'habilitar' ? ShieldCheck : undefined}
                  disabled={clave === 'habilitar' && corto} onClick={() => alAccion(x, clave, etiqueta)}>{clave === 'verificar' ? 'El dinero está en la cuenta' : clave === 'confirmar' && x.acciones.habilitar ? 'Confirmar sin vincular' : etiqueta}</Boton>
              ))}
            </div>
          )}
          {x.confirmado_por && <p className="text-xs text-texto-suave">Verificó {x.verificado_por ?? '—'} · Confirmó {x.confirmado_por}</p>}
        </div>
      </div>
    </section>
  )
}
